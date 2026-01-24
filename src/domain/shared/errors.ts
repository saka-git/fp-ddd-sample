export type RepositoryError = {
  kind: "RepositoryError";
  message: string;
};

export type DataInconsistencyError = {
  kind: "DataInconsistencyError";
  message: string;
};

export type DomainValueError = {
  kind: "DomainValueError";
  field: string;
  value: string;
  reason: string;
};
