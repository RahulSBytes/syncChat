import Joi from "joi";

export const signinSchema = Joi.object({
  fullName: Joi.string().trim().required().max(30),
  username: Joi.string().required().trim().min(3).max(20),
  bio: Joi.string().trim().max(200).allow("").optional(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
}).unknown(true);;

export const loginSchema = Joi.object({
  username: Joi.string().required().trim(),
  password: Joi.string().required(),
});
