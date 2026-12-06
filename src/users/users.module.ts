import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { UserRole } from '../database/models/user-role.model';
import { User } from '../database/models/user.model';
import { MeController } from './me.controller';
import { UserSyncInterceptor } from './user-sync.interceptor';
import { UsersService } from './users.service';

@Module({
  imports: [SequelizeModule.forFeature([User, UserRole])],
  controllers: [MeController],
  providers: [UsersService, UserSyncInterceptor],
  exports: [UsersService, UserSyncInterceptor],
})
export class UsersModule {}
