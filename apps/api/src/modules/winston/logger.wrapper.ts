/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Logger } from 'winston';

import type { ElksService } from '../elks/elks.service';

class LoggerWrapper {
  private logger: Logger;

  constructor(
    logger: Logger,
    private elksService: ElksService,
  ) {
    this.logger = logger;
  }

  info(message: any, ...meta: any[]) {
    // try {
    //   const data = JSON.parse(message?.message);
    //   // eslint-disable-next-line @typescript-eslint/no-floating-promises
    //   this.elksService.logAction(data);
    // } catch {
    //   /* empty */
    // }

    this.logger.info(message, ...meta);
  }
}

export default LoggerWrapper;
