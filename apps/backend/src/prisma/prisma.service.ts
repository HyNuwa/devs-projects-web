import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/index';
import { utcPool } from './database-session';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      adapter: new PrismaPg(utcPool(process.env.DATABASE_URL)),
    });
  }

  async onModuleInit() {
    await this.$connect();
    const [session] = await this.$queryRaw<
      { TimeZone: string }[]
    >`SHOW TimeZone`;
    if (session?.TimeZone !== 'UTC') {
      throw new Error(
        `La sesión de la base de datos corre en ${session?.TimeZone}, no en UTC.`,
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
