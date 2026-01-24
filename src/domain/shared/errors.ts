export type RepositoryError = Readonly<{
  kind: "RepositoryError";
  message: string;
}>;

export type DataInconsistencyError = Readonly<{
  kind: "DataInconsistencyError";
  message: string;
}>;

export type DomainValueError = Readonly<{
  kind: "DomainValueError";
  message: string;
}>;
