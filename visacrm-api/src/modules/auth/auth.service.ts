import { Injectable, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { Tenant } from '../../database/schemas/tenant.schema';
import { User, UserDocument } from '../../database/schemas/user.schema';
import { TenantSettings } from '../../database/schemas/tenant-settings.schema';
import { RefreshToken } from '../../database/schemas/refresh-token.schema';
import { RegisterInput, LoginInput, SubscriptionPlan, SubscriptionStatus, PaymentCurrency, SystemRole } from '@visacrm/shared';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Tenant.name) private readonly tenantModel: Model<Tenant>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(TenantSettings.name) private readonly tenantSettingsModel: Model<TenantSettings>,
    @InjectModel(RefreshToken.name) private readonly refreshTokenModel: Model<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(input: RegisterInput) {
    const slug = input.slug.toLowerCase().trim();
    
    // 1. Check if subdomain slug is already registered
    const existingTenant = await this.tenantModel.findOne({ slug });
    if (existingTenant) {
      throw new BadRequestException('Subdomain slug is already in use');
    }

    // 2. Check if owner email is already registered anywhere
    const existingUser = await this.userModel.findOne({ email: input.ownerEmail });
    if (existingUser) {
      throw new BadRequestException('Owner email address is already in use');
    }

    // 3. Create Tenant
    const tenant = await this.tenantModel.create({
      name: input.tenantName,
      slug,
      email: input.tenantEmail,
      phone: input.tenantPhone,
      isActive: true,
      subscriptionPlan: SubscriptionPlan.STARTER,
      subscriptionStatus: SubscriptionStatus.TRIAL,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
      maxStaff: 2,
      maxLeads: 50,
      maxStorageGB: 5,
    });

    // 4. Create Tenant Settings
    await this.tenantSettingsModel.create({
      tenantId: tenant._id,
      defaultCurrency: PaymentCurrency.PKR,
      invoicePrefix: 'INV',
      applicationPrefix: 'APP',
    });

    // 5. Hash password and create Owner user
    const passwordHash = await bcrypt.hash(input.ownerPassword, 10);
    const user = await this.userModel.create({
      tenantId: tenant._id,
      email: input.ownerEmail,
      passwordHash,
      firstName: input.ownerFirstName,
      lastName: input.ownerLastName,
      role: SystemRole.OWNER,
      isActive: true,
    });

    return this.generateTokens(user);
  }

  async login(input: LoginInput, resolvedTenantId?: string) {
    // 1. Locate user by email
    // If a tenant is resolved from the subdomain/header, restrict search to that tenant.
    // Otherwise, check globally (but suggest subdomain if multiple exist).
    let user: UserDocument | null = null;
    
    if (resolvedTenantId) {
      user = await this.userModel.findOne({
        email: input.email.toLowerCase().trim(),
        tenantId: resolvedTenantId,
      }).select('+passwordHash');
    } else {
      const users = await this.userModel.find({
        email: input.email.toLowerCase().trim(),
      }).select('+passwordHash');

      if (users.length > 1) {
        throw new BadRequestException(
          'Multiple accounts found with this email. Please log in using your specific subdomain.'
        );
      }
      user = users[0] || null;
    }

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // 2. Validate password
    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // 3. Generate tokens
    return this.generateTokens(user);
  }

  async refreshTokens(userId: string, token: string) {
    // Find valid refresh token
    const storedToken = await this.refreshTokenModel.findOne({
      userId,
      token,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Revoke old refresh token (rotate)
    storedToken.isRevoked = true;
    await storedToken.save();

    // Fetch active user
    const user = await this.userModel.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User is deactivated or not found');
    }

    return this.generateTokens(user);
  }

  async logout(token: string) {
    await this.refreshTokenModel.updateOne({ token }, { isRevoked: true });
  }

  async generateTokens(user: UserDocument) {
    const payload = {
      sub: user._id.toString(),
      email: user.email,
      tenantId: user.tenantId.toString(),
      role: user.role,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRATION_TIME') as any,
    });

    const refreshTokenValue = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRATION_TIME') as any,
    });

    // Parse refresh expiration (defaults to 7 days)
    const refreshExp = this.configService.get<string>('JWT_REFRESH_EXPIRATION_TIME') || '7d';
    const days = parseInt(refreshExp, 10);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (isNaN(days) ? 7 : days));

    await this.refreshTokenModel.create({
      userId: user._id,
      token: refreshTokenValue,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken: refreshTokenValue,
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        tenantId: user.tenantId,
      },
    };
  }

  async forgotPassword(email: string, tenantId?: string) {
    const filter: Record<string, any> = { email: email.toLowerCase().trim() };
    if (tenantId) {
      filter.tenantId = new Types.ObjectId(tenantId);
    }
    
    const user = await this.userModel.findOne(filter);
    if (!user) {
      return { message: 'If the email exists in our system, a password reset link has been sent.' };
    }

    const token = this.jwtService.sign(
      { userId: user._id.toString(), type: 'password-reset' },
      { secret: this.configService.get<string>('JWT_SECRET'), expiresIn: '1h' },
    );

    user.resetPasswordToken = token;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    console.log(`[PASSWORD RESET] Link: http://localhost:5173/reset-password?token=${token}`);

    return { message: 'If the email exists in our system, a password reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string) {
    let payload: any;
    try {
      payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });
    } catch (err) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    if (payload.type !== 'password-reset') {
      throw new BadRequestException('Invalid token type.');
    }

    const user = await this.userModel.findOne({
      _id: new Types.ObjectId(payload.userId),
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+passwordHash +resetPasswordToken +resetPasswordExpires');

    if (!user) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return { success: true, message: 'Password has been reset successfully.' };
  }
}
