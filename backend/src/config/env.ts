import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';

// Load .env from project root directory (using cwd for better reliability)
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.string().default('3000'),

    // MySQL
    MYSQL_HOST: z.string(),
    MYSQL_USER: z.string(),
    MYSQL_PASSWORD: z.string(),
    MYSQL_DATABASE: z.string(),
    MYSQL_PORT: z.string().default('3306'),

    // JWT
    JWT_SECRET: z.string().default('your-super-secret-key-change-in-production'),
    JWT_EXPIRES_IN: z.string().default('1d'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

    // Upload
    UPLOAD_DIR: z.string().default('./uploads'),

    // Gemini AI
    GEMINI_API_KEY: z.string().optional(),

    // FTP Commerce
    FTP_COMMERCE_HOST: z.string().optional(),
    FTP_COMMERCE_PORT: z.string().optional(),
    FTP_COMMERCE_USER: z.string().optional(),
    FTP_COMMERCE_PASSWORD: z.string().optional(),
    FTP_COMMERCE_PATH: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
    process.exit(1);
}

export const env = parsed.data;
