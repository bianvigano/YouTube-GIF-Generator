process
  .on("unhandledRejection", (reason: unknown, p: Promise<unknown>) => {
    console.error(reason, "Unhandled Rejection at Promise", p);
  })
  .on("uncaughtException", (err: unknown) => {
    console.error(err, "Uncaught Exception thrown");
    process.exit(1);
  });
