export interface CommandIO {
  output(message: string): void;
  question(query: string): Promise<string>;
}
