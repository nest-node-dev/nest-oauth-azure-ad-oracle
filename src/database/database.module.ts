import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SequelizeModule, SequelizeModuleOptions } from '@nestjs/sequelize';
import { AppConfig } from '../config/configuration';
import { AuditLog } from './models/audit-log.model';
import { Project } from './models/project.model';
import { UserRole } from './models/user-role.model';
import { User } from './models/user.model';

export const MODELS = [User, UserRole, Project, AuditLog];

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>): SequelizeModuleOptions => {
        const db = config.get('database', { infer: true });
        const sqlLogger = new Logger('Sequelize');

        // node-oracledb 6 runs in thin mode unless initOracleClient() is called,
        // so no Oracle Instant Client is needed. These keys are handed to oracledb.
        const dialectOptions: Record<string, unknown> = {};
        if (db.connectString) dialectOptions.connectString = db.connectString;
        if (db.configDir) dialectOptions.configDir = db.configDir;
        if (db.walletLocation) dialectOptions.walletLocation = db.walletLocation;
        if (db.walletPassword) dialectOptions.walletPassword = db.walletPassword;

        return {
          dialect: 'oracle',
          host: db.host,
          port: db.port,
          database: db.service, // service name, used to build host:port/service
          username: db.username,
          password: db.password,
          dialectOptions,
          pool: db.pool,
          logging: db.logging ? (sql: string) => sqlLogger.debug(sql) : false,
          models: MODELS,
          synchronize: db.autoSync,
          retryAttempts: 3,
          retryDelay: 3000,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
