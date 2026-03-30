export class WaldeUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WaldeUsageError';
  }
}

export class WaldeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WaldeValidationError';
  }
}
