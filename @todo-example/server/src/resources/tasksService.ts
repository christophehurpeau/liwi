import type { Task, TaskSummary, TasksService } from "@todo-example/modules";
import type { Update } from "liwi-mongo";
import type { ServiceResource } from "liwi-resources-server";
import { z } from "zod";
import { tasksStore } from "../stores/tasksStores.ts";

const labelSchema = z.string().trim().min(1).max(1000);

export const tasksService: ServiceResource<TasksService> = {
  paramsSchemas: {
    queries: {
      queryAll: z.object({
        completed: z.boolean().optional(),
        limit: z.int().positive().max(200),
        page: z.int().positive(),
      }),
    },
    operations: {
      create: z.object({
        task: z.object({ completed: z.boolean(), label: labelSchema }),
      }),
      patch: z.object({
        id: z.string(),
        patch: z.object({
          completed: z.boolean().optional(),
          label: labelSchema.optional(),
        }),
      }),
      setAllCompleted: z.object({ completed: z.boolean() }),
    },
  },
  queries: {
    queryAll: ({ completed, limit, page }) => {
      return tasksStore.createQueryCollection({
        criteria: completed == null ? {} : { completed },
        sort: { created: 1 },
        fields: { completed: 1, created: 1, label: 1 },
        transformer: ({ _id, completed, created, label }): TaskSummary => ({
          _id,
          completed,
          created,
          label,
        }),
        limit,
        skip: (page - 1) * limit,
      });
    },

    queryWithoutParams: async () => {
      // check async/await
      await new Promise((resolve) => {
        resolve(undefined);
      });

      return tasksStore.createQueryCollection({
        sort: { created: 1 },
        limit: 100,
      });
    },
  },
  operations: {
    create: ({ task }) => {
      return tasksStore.insertOne(task);
    },
    patch: async ({ id, patch }) => {
      const task = await tasksStore.findByKey(id);
      if (!task) throw new Error("Invalid task");

      const update: Update<Task>["$set"] = {};
      if (patch.completed != null) update.completed = patch.completed;
      if (patch.label != null) update.label = patch.label;

      return tasksStore.partialUpdateOne(task, { $set: update });
    },
    setAllCompleted: ({ completed }) => {
      return tasksStore.partialUpdateMany(
        { completed: !completed },
        { $set: { completed } },
      );
    },
    clearCompleted: () => {
      return tasksStore.deleteMany({ completed: true });
    },
  },
};
