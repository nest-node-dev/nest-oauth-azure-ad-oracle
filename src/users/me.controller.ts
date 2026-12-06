import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { TokenClaims } from '../auth/auth.types';
import { CurrentClaims, CurrentProfile } from '../auth/current-user.decorator';
import { LocalProfile } from './users.service';

@ApiTags('me')
@Controller('me')
export class MeController {
  @Get()
  @ApiOperation({ summary: 'Token claims and the local profile of the caller' })
  getMe(@CurrentClaims() claims: TokenClaims, @CurrentProfile() profile: LocalProfile) {
    return { claims, profile };
  }
}
