import { accountCleanupQueue } from "./accountCleanup";
import { emailQueue } from "./email";
import { formAnalysisQueue } from "./formAnalysis";
import { maintenanceQueue } from "./maintenance";

export * from "./accountCleanup";
export * from "./email";
export * from "./formAnalysis";
export * from "./maintenance";

/** Every queue must be listed here, or it stays open at shutdown. */
export const closeQueues = async (): Promise<void> => {
  await formAnalysisQueue.close();
  await maintenanceQueue.close();
  await accountCleanupQueue.close();
  await emailQueue.close();
};
