import { z } from "zod";

export const createProductSchema = z.object({
  sku: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  price: z.number().positive(),
  stock_quantity: z.number().int().min(0).optional().default(0),
  specs_config: z.record(z.string(), z.any()).optional(),
  image_url: z.string().url().optional(),
  is_published: z.boolean().optional().default(true),
});

export const updateProductSchema = z.object({
  id: z.string().uuid(),
  data: z.object({
    sku: z.string().max(50).optional(),
    name: z.string().max(200).optional(),
    description: z.string().optional(),
    price: z.number().positive().optional(),
    stock_quantity: z.number().int().min(0).optional(),
    specs_config: z.record(z.string(), z.any()).optional(),
    image_url: z.string().url().optional(),
    is_published: z.boolean().optional(),
  }),
});

export const deleteProductSchema = z.object({
  id: z.string().uuid(),
});

export const togglePublishSchema = z.object({
  id: z.string().uuid(),
  is_published: z.boolean(),
});
