import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AppConfig } from './config/configuration';
import { setupSwagger } from './swagger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<AppConfig, true>>(ConfigService);

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableShutdownHooks();

  const { port, swaggerEnabled } = config.get('app', { infer: true });
  if (swaggerEnabled) setupSwagger(app, config.get('azure', { infer: true }));

  await app.listen(port);
  new Logger('Bootstrap').log(`Listening on http://localhost:${port}${swaggerEnabled ? ' (docs at /docs)' : ''}`);
}

void bootstrap();
