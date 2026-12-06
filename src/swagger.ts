import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppConfig } from './config/configuration';

/**
 * Swagger UI at /docs. The Authorize button runs the authorization code flow with
 * PKCE against Entra ID, so no client secret is involved.
 */
export function setupSwagger(app: INestApplication, azure: AppConfig['azure']): void {
  const { apiScope, authorizationUrl, tokenUrl, swaggerClientId } = azure;

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Entra ID + Oracle demo API')
      .setDescription('Validates Entra ID access tokens and keeps local users, roles and projects in Oracle.')
      .setVersion('1.0')
      .addOAuth2(
        {
          type: 'oauth2',
          flows: {
            authorizationCode: {
              authorizationUrl,
              tokenUrl,
              scopes: { [apiScope]: 'Call the API as the signed-in user' },
            },
          },
        },
        'entra',
      )
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearer')
      .addSecurityRequirements('entra', [apiScope])
      .addSecurityRequirements('bearer')
      .build(),
  );

  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      initOAuth: {
        clientId: swaggerClientId,
        usePkceWithAuthorizationCodeGrant: true,
        scopes: [apiScope],
      },
    },
  });
}
