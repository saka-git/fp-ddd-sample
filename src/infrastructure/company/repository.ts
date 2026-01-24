import { ResultAsync, err } from "neverthrow";
import { eq } from "drizzle-orm";
import type { DbClient } from "../../db/client.js";
import * as schema from "../../db/schema.js";
import { CompanyName } from "../../domain/company/valueObjects.js";
import type { RepositoryError } from "../../domain/shared/errors.js";
import type { GetCompanyName } from "../../domain/invitation/ports.js";
import { mapDomainValueToDataInconsistency } from "../shared/errorMapping.js";

export const getCompanyName =
  (db: DbClient): GetCompanyName =>
  (companyId) => {
    return ResultAsync.fromPromise(
      db
        .select({ name: schema.companies.name })
        .from(schema.companies)
        .where(eq(schema.companies.id, companyId))
        .limit(1),
      (error): RepositoryError => ({
        kind: "RepositoryError" as const,
        message: error instanceof Error ? error.message : "Unknown error",
      })
    ).andThen((rows) => {
      const row = rows[0];
      if (!row) {
        return err({
          kind: "CompanyNotFoundError" as const,
          message: `Company not found: ${companyId}`,
        });
      }
      return CompanyName(row.name).mapErr(mapDomainValueToDataInconsistency);
    });
  };
