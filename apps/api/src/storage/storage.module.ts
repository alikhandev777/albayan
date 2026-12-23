import { Global, Module } from "@nestjs/common";
import path from "node:path";
import { ENV, type Env } from "../config/env";
import { DevStorageController } from "./dev-storage.controller";
import { LocalStorageDriver } from "./local.driver";
import { S3StorageDriver } from "./s3.driver";
import { STORAGE, type StorageDriver } from "./storage.driver";

@Global()
@Module({
  // The dev endpoints only exist outside production, and only when a local driver is configured (checked per request).
  controllers: [DevStorageController],
  providers: [
    {
      provide: STORAGE,
      inject: [ENV],
      useFactory: (env: Env): StorageDriver =>
        env.STORAGE_DRIVER === "s3"
          ? new S3StorageDriver(env)
          : new LocalStorageDriver({
              apiUrl: env.API_URL,
              mode: env.STORAGE_DRIVER === "memory" ? "memory" : "disk",
              rootDir: path.resolve(process.cwd(), ".storage"),
            }),
    },
  ],
  exports: [STORAGE],
})
export class StorageModule {}
