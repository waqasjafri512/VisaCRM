import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => {
          const authHeader = req.headers['x-refresh-token'] || req.headers['authorization'];
          if (authHeader && typeof authHeader === 'string') {
            if (authHeader.startsWith('Bearer ')) {
              return authHeader.substring(7);
            }
            return authHeader;
          }
          return req.body?.refreshToken;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_REFRESH_SECRET'),
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: { sub: string; email: string; tenantId: string; role: string }) {
    let refreshToken = '';
    const authHeader = req.headers['x-refresh-token'] || req.headers['authorization'];
    if (authHeader && typeof authHeader === 'string') {
      refreshToken = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : authHeader;
    } else {
      refreshToken = req.body?.refreshToken;
    }

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    return {
      userId: payload.sub,
      email: payload.email,
      tenantId: payload.tenantId,
      role: payload.role,
      token: refreshToken,
    };
  }
}
