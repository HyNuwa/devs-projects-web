import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

const DEV_RATE_LIMIT_SECRET = 'devsproject-dev-rate-limit-secret';
const RATE_LIMIT_SECRET_MIN = 32;

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @IsNumber()
  @Min(1)
  @Max(65535)
  PORT: number = 3001;

  @IsString()
  API_PREFIX: string = 'api/v1';

  @IsString()
  CORS_ORIGIN: string = 'http://localhost:3000';

  @IsString()
  FRONTEND_URL: string = 'http://localhost:3000';

  @IsString()
  DATABASE_URL: string;

  @IsString()
  JWT_SECRET: string;

  @IsNumber()
  JWT_EXPIRATION: number = 900;

  @IsNumber()
  @Min(1)
  COMMUNITY_WRITE_RATE_LIMIT: number = 6;

  @IsNumber()
  @Min(1000)
  COMMUNITY_WRITE_RATE_TTL_MS: number = 60000;

  @IsNumber()
  @Min(1)
  COMMUNITY_DUPLICATE_WINDOW_DAYS: number = 180;

  /** Shared rate-limit counters; memory when unset (development and tests). */
  @IsOptional()
  @IsString()
  REDIS_URL?: string;

  /** Keys limit counters by email without storing the address. */
  @IsString()
  RATE_LIMIT_SECRET: string = DEV_RATE_LIMIT_SECRET;

  /** Proxy hops whose X-Forwarded-For is trusted; 0 trusts none. */
  @IsInt()
  @Min(0)
  TRUST_PROXY: number = 0;

  /**
   * The platform's first cuatrimestre, for «Primera camada» (inclusive ISO dates).
   * Unset: nobody earns it.
   */
  @IsOptional()
  @IsISO8601({ strict: true })
  FOUNDER_WINDOW_START?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  FOUNDER_WINDOW_END?: string;

  @IsString()
  SMTP_HOST: string = 'localhost';

  @IsNumber()
  SMTP_PORT: number = 1025;

  @IsString()
  SMTP_USER: string = '';

  @IsString()
  SMTP_PASS: string = '';

  @IsString()
  FROM_EMAIL: string = 'noreply@devsproject.local';
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  const messages = errors.map((err) => {
    const constraints = err.constraints
      ? Object.values(err.constraints).join(', ')
      : 'unknown error';
    return `  - ${err.property}: ${constraints}`;
  });
  // Production must share limits between instances and must not use the
  // development secret, so both come from the environment, not the defaults.
  if (validatedConfig.NODE_ENV === Environment.Production) {
    for (const name of ['REDIS_URL', 'RATE_LIMIT_SECRET']) {
      if (!config[name]) messages.push(`  - ${name}: required in production`);
    }
    const secret = config.RATE_LIMIT_SECRET;
    if (
      typeof secret === 'string' &&
      (secret === DEV_RATE_LIMIT_SECRET ||
        secret.length < RATE_LIMIT_SECRET_MIN)
    ) {
      messages.push(
        `  - RATE_LIMIT_SECRET: at least ${RATE_LIMIT_SECRET_MIN} characters, not the development one`,
      );
    }

    for (const name of [
      'SMTP_HOST',
      'SMTP_PORT',
      'SMTP_USER',
      'SMTP_PASS',
      'FROM_EMAIL',
    ]) {
      const value = config[name];
      if (typeof value !== 'string' || !value.trim()) {
        messages.push(`  - ${name}: required in production`);
      }
    }
  }

  // «Primera camada» needs its whole window; half of one is a mistake.
  if (
    Boolean(config.FOUNDER_WINDOW_START) !== Boolean(config.FOUNDER_WINDOW_END)
  ) {
    messages.push(
      '  - FOUNDER_WINDOW_START, FOUNDER_WINDOW_END: set both or neither',
    );
  }

  if (messages.length > 0) {
    const errorMessages = messages.join('\n');

    throw new Error(
      `\n❌ Environment validation failed:\n${errorMessages}\n\n` +
        `Check your .env file against .env.example\n`,
    );
  }

  return validatedConfig;
}
