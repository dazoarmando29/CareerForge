/**
 * Minimal type declarations for sql.js (the package ships no types and we keep
 * the dependency surface small). Only the API surface used by the playground.
 */
declare module "sql.js" {
  interface SqlJsQueryResult {
    columns: string[];
    values: unknown[][];
  }

  interface SqlJsDatabase {
    run(sql: string, params?: unknown[]): SqlJsDatabase;
    exec(sql: string): SqlJsQueryResult[];
    prepare(sql: string): {
      bind(params?: unknown[]): boolean;
      step(): boolean;
      getAsObject(): Record<string, unknown>;
      get(): unknown[];
      free(): boolean;
    };
    export(): Uint8Array;
    close(): void;
  }

  interface SqlJsStatic {
    Database: new (data?: ArrayLike<number> | Buffer | null) => SqlJsDatabase;
  }

  interface SqlJsConfig {
    locateFile?: (file: string) => string;
  }

  function initSqlJs(config?: SqlJsConfig): Promise<SqlJsStatic>;
  export default initSqlJs;
  export type { SqlJsDatabase, SqlJsStatic, SqlJsQueryResult };
}
