/** The database's code for what went wrong, such as 23505 for "already taken". */
export const errorCode = (err: unknown) =>
  typeof err === "object" && err !== null && "code" in err ? err.code : undefined;
