import multer from "multer";
import { multerOptions } from "../config/multer.js";
import { ValidationAppError } from "../utils/AppError.js";
import type { Request, Response, NextFunction } from "express";

const uploader = multer(multerOptions);

/** Single-file upload middleware (`field` defaults to `file`) */
export function upload(field = "file") {
  return (req: Request, res: Response, next: NextFunction): void => {
    uploader.single(field)(req, res, (err: unknown) => {
      if (err) {
        next(new ValidationAppError(err instanceof Error ? err.message : "Upload failed"));
        return;
      }
      next();
    });
  };
}

/** Multi-file upload middleware */
export function uploadMany(field = "files", maxCount = 10) {
  return (req: Request, res: Response, next: NextFunction): void => {
    uploader.array(field, maxCount)(req, res, (err: unknown) => {
      if (err) {
        next(new ValidationAppError(err instanceof Error ? err.message : "Upload failed"));
        return;
      }
      next();
    });
  };
}
