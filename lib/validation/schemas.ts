import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  rememberMe: z.boolean().optional().default(false),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(120, "Full name is too long."),
    businessName: z
      .string()
      .trim()
      .min(2, "Business/company name must be at least 2 characters.")
      .max(140, "Business name is too long."),
    businessType: z.string().trim().max(100).optional(),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z
      .string()
      .trim()
      .min(7, "Enter a valid phone number.")
      .max(30, "Phone number is too long."),
    country: z.string().trim().max(80).optional(),
    defaultCurrency: z
      .enum(["PKR", "USD", "EUR", "GBP", "AED", "SAR"])
      .optional(),
    address: z.string().trim().max(300).optional(),
    selectedPlanCode: z.string().trim().max(60).optional(),
    purchaseIntent: z.enum(["trial", "buy"]).optional(),
    otpCode: z.string().trim().max(10).optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password is too long."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message:
        "You must accept the Terms and Conditions and Privacy Policy to create an account.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(16, "Invalid reset token."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const saasAdminBootstrapSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required.").max(120),
    email: z.string().trim().email("Enter a valid administrator email."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Confirm password is required."),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().max(30).optional(),
  businessName: z.string().trim().max(140).optional(),
  subject: z
    .string()
    .trim()
    .min(2, "Subject must be at least 2 characters.")
    .max(200),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(5000),
});

export const checkoutRequestSchema = z.object({
  planCode: z.string().trim().min(1, "Select a plan."),
  displayCurrency: z.enum(["PKR", "USD", "EUR", "GBP", "AED", "SAR"]),
  provider: z.enum(["stripe", "gopayfast", "manual_bank_transfer"]),
  businessId: z.string().trim().optional(),
  manualChannel: z.enum(["bank", "wallet"]).optional(),
  manualReference: z.string().trim().max(120).optional(),
  senderName: z.string().trim().max(120).optional(),
  paymentDate: z.string().trim().max(40).optional(),
  acceptTerms: z.boolean().optional().default(true),
});
