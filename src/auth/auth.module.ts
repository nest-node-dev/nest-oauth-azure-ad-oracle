import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '../config/configuration';
import { AUTH_OPTIONS } from './auth.types';
import { TokenValidatorService } from './token-validator.service';

@Module({
  providers: [
    {
      provide: AUTH_OPTIONS,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => config.get('azure', { infer: true }).auth,
    },
    TokenValidatorService,
  ],
  exports: [TokenValidatorService],
})
export class AuthModule {}
