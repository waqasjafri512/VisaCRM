import { Controller, Post, Get, Body, UseGuards, Req, UsePipes } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { loginSchema, registerSchema } from '@visacrm/shared';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @UsePipes(new ZodValidationPipe(registerSchema))
  async register(@Body() body: any) {
    return this.authService.register(body);
  }

  @Public()
  @Post('login')
  @UsePipes(new ZodValidationPipe(loginSchema))
  async login(@Body() body: any, @Req() req: any) {
    // Resolve user scoped by the tenant identifier (from subdomain or header) if available
    return this.authService.login(body, req.tenantId);
  }

  @Public()
  @UseGuards(AuthGuard('jwt-refresh'))
  @Post('refresh')
  async refresh(@Req() req: any) {
    const { userId, token } = req.user;
    return this.authService.refreshTokens(userId, token);
  }

  @Post('logout')
  async logout(@Body('refreshToken') bodyToken: string, @Req() req: any) {
    // Attempt to extract from body or Authorization headers
    let token = bodyToken;
    if (!token) {
      const authHeader = req.headers['x-refresh-token'] || req.headers['authorization'];
      if (authHeader && typeof authHeader === 'string') {
        token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : authHeader;
      }
    }
    if (token) {
      await this.authService.logout(token);
    }
    return { success: true, message: 'Logged out successfully' };
  }

  @Get('me')
  async getProfile(@CurrentUser() user: any) {
    return {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      tenantId: user.tenantId,
    };
  }

  @Public()
  @Post('forgot-password')
  async forgotPassword(@Body('email') email: string, @Req() req: any) {
    return this.authService.forgotPassword(email, req.tenantId);
  }

  @Public()
  @Post('reset-password')
  async resetPassword(@Body('token') token: string, @Body('password') password: string) {
    return this.authService.resetPassword(token, password);
  }
}
