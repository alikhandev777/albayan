import { Global, Inject, Injectable, Module, type OnApplicationShutdown } from "@nestjs/common";
import { createDatabase, type Database, type DatabaseHandle } from "@albayan/database";
import { ENV, type Env } from "../config/env";

export const DB_HANDLE = Symbol("DB_HANDLE");
export const DB = Symbol("DB");

@Injectable()
class DatabaseLifecycle implements OnApplicationShutdown {
  constructor(@Inject(DB_HANDLE) private readonly handle: DatabaseHandle) {}
  async onApplicationShutdown(): Promise<void> {
    await this.handle.close();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: DB_HANDLE,
      inject: [ENV],
      useFactory: (env: Env): DatabaseHandle => createDatabase(env.DATABASE_URL, { max: env.DB_POOL_MAX }),
    },
    { provide: DB, inject: [DB_HANDLE], useFactory: (h: DatabaseHandle): Database => h.db },
    DatabaseLifecycle,
  ],
  exports: [DB, DB_HANDLE],
})
export class DatabaseModule {}
