export interface Command {
  execute(args: string[]): Promise<boolean>;
}

export class CallbackCommand implements Command {
  constructor(
    private readonly action: (args: string[]) => boolean | Promise<boolean>
  ) {}

  public async execute(args: string[]): Promise<boolean> {
    return this.action(args);
  }
}
