import type {
  DataInconsistencyError,
  DomainValueError,
} from "../../domain/shared/errors.js";

/**
 * DomainValueError を DataInconsistencyError に変換します。
 */
export const mapDomainValueToDataInconsistency = (
  error: DomainValueError
): DataInconsistencyError => ({
  kind: "DataInconsistencyError",
  message: `${error.field}: ${error.reason}`,
});
