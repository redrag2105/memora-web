"use client";

import { useRef, useState, useCallback, useLayoutEffect } from "react";
import gsap from "gsap";
import { CreditCard, Calendar, Lock, ChevronLeft } from "lucide-react";
import { AnimatedInput, AnimatedSelect, SubmitButton } from "./form-elements";
import { StepIndicator, type CheckoutStep } from "./step-indicator";
import {
  useAutoHeight,
  useStepTransition,
  useSubmitButton,
  useInputValidation,
} from "./use-checkout-animations";
import { cn } from "@/lib/utils";

// ============================================
// Form Data Types
// ============================================
interface ShippingData {
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  apartment?: string;
  city: string;
  country: string;
  state: string;
  zipCode: string;
  phone: string;
}

interface PaymentData {
  cardNumber: string;
  cardName: string;
  expiry: string;
  cvc: string;
}

interface FormErrors {
  [key: string]: string;
}

// ============================================
// Checkout Form Component
// ============================================
interface CheckoutFormProps {
  onComplete: () => void;
}

export function CheckoutForm({ onComplete }: CheckoutFormProps) {
  const [currentStep, setCurrentStep] = useState<CheckoutStep>("shipping");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  // Form data
  const [shippingData, setShippingData] = useState<ShippingData>({
    email: "",
    firstName: "",
    lastName: "",
    address: "",
    apartment: "",
    city: "",
    country: "",
    state: "",
    zipCode: "",
    phone: "",
  });

  const [paymentData, setPaymentData] = useState<PaymentData>({
    cardNumber: "",
    cardName: "",
    expiry: "",
    cvc: "",
  });

  // Refs
  const formRef = useRef<HTMLFormElement>(null);
  const stepsContainerRef = useRef<HTMLDivElement>(null);
  const shippingRef = useRef<HTMLDivElement>(null);
  const paymentRef = useRef<HTMLDivElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);

  // Animation hooks
  const { animateStepChange } = useStepTransition();
  const { buttonRef, startLoading, showSuccess, showError } = useSubmitButton();
  const { shakeInput } = useInputValidation();

  // Get step ref
  const getStepRef = useCallback((step: CheckoutStep) => {
    switch (step) {
      case "shipping":
        return shippingRef;
      case "payment":
        return paymentRef;
      case "review":
        return reviewRef;
    }
  }, []);

  // Validate shipping
  const validateShipping = useCallback(() => {
    const newErrors: FormErrors = {};

    if (!shippingData.email) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shippingData.email)) {
      newErrors.email = "Invalid email format";
    }

    if (!shippingData.firstName) newErrors.firstName = "First name is required";
    if (!shippingData.lastName) newErrors.lastName = "Last name is required";
    if (!shippingData.address) newErrors.address = "Address is required";
    if (!shippingData.city) newErrors.city = "City is required";
    if (!shippingData.country) newErrors.country = "Country is required";
    if (!shippingData.state) newErrors.state = "State is required";
    if (!shippingData.zipCode) newErrors.zipCode = "ZIP code is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [shippingData]);

  // Validate payment
  const validatePayment = useCallback(() => {
    const newErrors: FormErrors = {};

    if (!paymentData.cardNumber) {
      newErrors.cardNumber = "Card number is required";
    } else if (paymentData.cardNumber.replace(/\s/g, "").length < 16) {
      newErrors.cardNumber = "Invalid card number";
    }

    if (!paymentData.cardName) newErrors.cardName = "Name on card is required";
    if (!paymentData.expiry) {
      newErrors.expiry = "Expiry date is required";
    } else if (!/^\d{2}\/\d{2}$/.test(paymentData.expiry)) {
      newErrors.expiry = "Use MM/YY format";
    }
    if (!paymentData.cvc) {
      newErrors.cvc = "CVC is required";
    } else if (paymentData.cvc.length < 3) {
      newErrors.cvc = "Invalid CVC";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [paymentData]);

  // Navigate to next step
  const goToNextStep = useCallback(() => {
    const stepOrder: CheckoutStep[] = ["shipping", "payment", "review"];
    const currentIndex = stepOrder.indexOf(currentStep);

    // Validate current step
    if (currentStep === "shipping" && !validateShipping()) {
      // Shake first error field
      const firstErrorKey = Object.keys(errors)[0];
      const errorInput = formRef.current?.querySelector(
        `[name="${firstErrorKey}"]`,
      )?.parentElement;
      if (errorInput) shakeInput(errorInput as HTMLElement);
      return;
    }

    if (currentStep === "payment" && !validatePayment()) {
      return;
    }

    if (currentIndex < stepOrder.length - 1) {
      const nextStep = stepOrder[currentIndex + 1];
      const outRef = getStepRef(currentStep);
      const inRef = getStepRef(nextStep);

      animateStepChange(outRef.current, inRef.current, "forward", () =>
        setCurrentStep(nextStep),
      );
    }
  }, [
    currentStep,
    validateShipping,
    validatePayment,
    errors,
    shakeInput,
    getStepRef,
    animateStepChange,
  ]);

  // Navigate to previous step
  const goToPrevStep = useCallback(() => {
    const stepOrder: CheckoutStep[] = ["shipping", "payment", "review"];
    const currentIndex = stepOrder.indexOf(currentStep);

    if (currentIndex > 0) {
      const prevStep = stepOrder[currentIndex - 1];
      const outRef = getStepRef(currentStep);
      const inRef = getStepRef(prevStep);

      animateStepChange(outRef.current, inRef.current, "backward", () =>
        setCurrentStep(prevStep),
      );
    }
  }, [currentStep, getStepRef, animateStepChange]);

  // Go to specific step
  const goToStep = useCallback(
    (step: CheckoutStep) => {
      const stepOrder: CheckoutStep[] = ["shipping", "payment", "review"];
      const targetIndex = stepOrder.indexOf(step);
      const currentIndex = stepOrder.indexOf(currentStep);

      if (targetIndex < currentIndex) {
        const outRef = getStepRef(currentStep);
        const inRef = getStepRef(step);
        const direction = targetIndex < currentIndex ? "backward" : "forward";

        animateStepChange(outRef.current, inRef.current, direction, () =>
          setCurrentStep(step),
        );
      }
    },
    [currentStep, getStepRef, animateStepChange],
  );

  // Handle form submission
  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      if (currentStep !== "review") {
        goToNextStep();
        return;
      }

      setIsSubmitting(true);
      startLoading();

      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Simulate success (80% chance) or error
      const isSuccess = Math.random() > 0.2;

      if (isSuccess) {
        showSuccess(() => {
          onComplete();
        });
      } else {
        showError();
        setIsSubmitting(false);
      }
    },
    [
      currentStep,
      goToNextStep,
      startLoading,
      showSuccess,
      showError,
      onComplete,
    ],
  );

  // Format card number
  const formatCardNumber = (value: string) => {
    const cleaned = value.replace(/\D/g, "").slice(0, 16);
    const groups = cleaned.match(/.{1,4}/g);
    return groups ? groups.join(" ") : "";
  };

  // Format expiry
  const formatExpiry = (value: string) => {
    const cleaned = value.replace(/\D/g, "").slice(0, 4);
    if (cleaned.length >= 2) {
      return cleaned.slice(0, 2) + "/" + cleaned.slice(2);
    }
    return cleaned;
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-8">
      {/* Step Indicator */}
      <StepIndicator currentStep={currentStep} onStepClick={goToStep} />

      {/* Steps Container */}
      <div ref={stepsContainerRef} className="relative min-h-[400px]">
        {/* Shipping Step */}
        <div
          ref={shippingRef}
          className={cn(
            "space-y-6",
            currentStep !== "shipping" &&
              "pointer-events-none absolute inset-0 opacity-0",
          )}
        >
          <div>
            <h2 className="text-xl font-semibold text-ring-primary">
              Shipping Information
            </h2>
            <p className="mt-1 text-sm text-ring-primary/50">
              Enter your shipping details below
            </p>
          </div>

          {/* Contact */}
          <AnimatedInput
            label="Email Address"
            name="email"
            type="email"
            placeholder="you@example.com"
            required
            value={shippingData.email}
            onChange={(e) =>
              setShippingData({ ...shippingData, email: e.target.value })
            }
            onBlur={() => {
              if (
                shippingData.email &&
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shippingData.email)
              ) {
                setErrors({ ...errors, email: "Invalid email format" });
              } else {
                const { email, ...rest } = errors;
                setErrors(rest);
              }
            }}
            error={errors.email}
            success={!errors.email && shippingData.email.length > 0}
          />

          {/* Name */}
          <div className="grid gap-4 sm:grid-cols-2">
            <AnimatedInput
              label="First Name"
              name="firstName"
              placeholder="John"
              required
              value={shippingData.firstName}
              onChange={(e) =>
                setShippingData({ ...shippingData, firstName: e.target.value })
              }
              error={errors.firstName}
              success={!errors.firstName && shippingData.firstName.length > 0}
            />
            <AnimatedInput
              label="Last Name"
              name="lastName"
              placeholder="Doe"
              required
              value={shippingData.lastName}
              onChange={(e) =>
                setShippingData({ ...shippingData, lastName: e.target.value })
              }
              error={errors.lastName}
              success={!errors.lastName && shippingData.lastName.length > 0}
            />
          </div>

          {/* Address */}
          <AnimatedInput
            label="Street Address"
            name="address"
            placeholder="123 Main St"
            required
            value={shippingData.address}
            onChange={(e) =>
              setShippingData({ ...shippingData, address: e.target.value })
            }
            error={errors.address}
            success={!errors.address && shippingData.address.length > 0}
          />

          <AnimatedInput
            label="Apartment, suite, etc. (optional)"
            name="apartment"
            placeholder="Apt 4B"
            value={shippingData.apartment}
            onChange={(e) =>
              setShippingData({ ...shippingData, apartment: e.target.value })
            }
          />

          {/* City, State, ZIP */}
          <div className="grid gap-4 sm:grid-cols-3">
            <AnimatedInput
              label="City"
              name="city"
              placeholder="New York"
              required
              value={shippingData.city}
              onChange={(e) =>
                setShippingData({ ...shippingData, city: e.target.value })
              }
              error={errors.city}
              success={!errors.city && shippingData.city.length > 0}
            />
            <AnimatedSelect
              label="State"
              name="state"
              required
              value={shippingData.state}
              onChange={(e) =>
                setShippingData({ ...shippingData, state: e.target.value })
              }
              error={errors.state}
              options={[
                { value: "NY", label: "New York" },
                { value: "CA", label: "California" },
                { value: "TX", label: "Texas" },
                { value: "FL", label: "Florida" },
                { value: "IL", label: "Illinois" },
              ]}
            />
            <AnimatedInput
              label="ZIP Code"
              name="zipCode"
              placeholder="10001"
              required
              value={shippingData.zipCode}
              onChange={(e) =>
                setShippingData({ ...shippingData, zipCode: e.target.value })
              }
              error={errors.zipCode}
              success={!errors.zipCode && shippingData.zipCode.length > 0}
            />
          </div>

          {/* Country */}
          <AnimatedSelect
            label="Country"
            name="country"
            required
            value={shippingData.country}
            onChange={(e) =>
              setShippingData({ ...shippingData, country: e.target.value })
            }
            error={errors.country}
            options={[
              { value: "US", label: "United States" },
              { value: "CA", label: "Canada" },
              { value: "UK", label: "United Kingdom" },
              { value: "AU", label: "Australia" },
            ]}
          />

          {/* Phone */}
          <AnimatedInput
            label="Phone Number"
            name="phone"
            type="tel"
            placeholder="+1 (555) 123-4567"
            value={shippingData.phone}
            onChange={(e) =>
              setShippingData({ ...shippingData, phone: e.target.value })
            }
          />
        </div>

        {/* Payment Step */}
        <div
          ref={paymentRef}
          className={cn(
            "space-y-6",
            currentStep !== "payment" &&
              "pointer-events-none absolute inset-0 opacity-0",
          )}
        >
          <div>
            <h2 className="text-xl font-semibold text-ring-primary">
              Payment Details
            </h2>
            <p className="mt-1 text-sm text-ring-primary/50">
              Your payment information is encrypted and secure
            </p>
          </div>

          {/* Card Number */}
          <div className="relative">
            <AnimatedInput
              label="Card Number"
              name="cardNumber"
              placeholder="4242 4242 4242 4242"
              required
              value={paymentData.cardNumber}
              onChange={(e) =>
                setPaymentData({
                  ...paymentData,
                  cardNumber: formatCardNumber(e.target.value),
                })
              }
              error={errors.cardNumber}
              success={
                !errors.cardNumber &&
                paymentData.cardNumber.replace(/\s/g, "").length === 16
              }
            />
            <CreditCard className="absolute top-9 right-4 h-5 w-5 text-ring-primary/40" />
          </div>

          {/* Cardholder Name */}
          <AnimatedInput
            label="Name on Card"
            name="cardName"
            placeholder="John Doe"
            required
            value={paymentData.cardName}
            onChange={(e) =>
              setPaymentData({ ...paymentData, cardName: e.target.value })
            }
            error={errors.cardName}
            success={!errors.cardName && paymentData.cardName.length > 0}
          />

          {/* Expiry & CVC */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="relative">
              <AnimatedInput
                label="Expiry Date"
                name="expiry"
                placeholder="MM/YY"
                required
                value={paymentData.expiry}
                onChange={(e) =>
                  setPaymentData({
                    ...paymentData,
                    expiry: formatExpiry(e.target.value),
                  })
                }
                error={errors.expiry}
                success={
                  !errors.expiry && /^\d{2}\/\d{2}$/.test(paymentData.expiry)
                }
              />
              <Calendar className="absolute top-9 right-4 h-5 w-5 text-ring-primary/40" />
            </div>
            <div className="relative">
              <AnimatedInput
                label="CVC"
                name="cvc"
                placeholder="123"
                required
                maxLength={4}
                value={paymentData.cvc}
                onChange={(e) =>
                  setPaymentData({
                    ...paymentData,
                    cvc: e.target.value.replace(/\D/g, "").slice(0, 4),
                  })
                }
                error={errors.cvc}
                success={!errors.cvc && paymentData.cvc.length >= 3}
              />
              <Lock className="absolute top-9 right-4 h-5 w-5 text-ring-primary/40" />
            </div>
          </div>

          {/* Security Note */}
          <div className="flex items-center gap-2 rounded-lg bg-green-50 p-4 text-sm text-green-700">
            <Lock className="h-4 w-4 flex-shrink-0" />
            <p>
              Your payment information is encrypted with 256-bit SSL security
            </p>
          </div>
        </div>

        {/* Review Step */}
        <div
          ref={reviewRef}
          className={cn(
            "space-y-6",
            currentStep !== "review" &&
              "pointer-events-none absolute inset-0 opacity-0",
          )}
        >
          <div>
            <h2 className="text-xl font-semibold text-ring-primary">
              Review Your Order
            </h2>
            <p className="mt-1 text-sm text-ring-primary/50">
              Please confirm your details before placing the order
            </p>
          </div>

          {/* Shipping Summary */}
          <div className="rounded-lg border border-ring-primary/10 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-medium text-ring-primary">Shipping Address</h3>
              <button
                type="button"
                onClick={() => goToStep("shipping")}
                className="text-sm font-medium text-blue-600 hover:text-blue-700"
              >
                Edit
              </button>
            </div>
            <div className="text-sm text-ring-primary/60">
              <p className="font-medium text-ring-primary">
                {shippingData.firstName} {shippingData.lastName}
              </p>
              <p>{shippingData.address}</p>
              {shippingData.apartment && <p>{shippingData.apartment}</p>}
              <p>
                {shippingData.city}, {shippingData.state} {shippingData.zipCode}
              </p>
              <p>{shippingData.email}</p>
            </div>
          </div>

          {/* Payment Summary */}
          <div className="rounded-lg border border-ring-primary/10 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-medium text-ring-primary">Payment Method</h3>
              <button
                type="button"
                onClick={() => goToStep("payment")}
                className="text-sm font-medium text-blue-600 hover:text-blue-700"
              >
                Edit
              </button>
            </div>
            <div className="flex items-center gap-3 text-sm text-ring-primary/60">
              <CreditCard className="h-5 w-5 text-ring-primary/40" />
              <span>•••• •••• •••• {paymentData.cardNumber.slice(-4)}</span>
              <span className="text-ring-primary/40">|</span>
              <span>Expires {paymentData.expiry}</span>
            </div>
          </div>

          {/* Terms */}
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              required
              className="mt-0.5 h-4 w-4 rounded border-ring-primary/15 text-ring-primary focus:ring-ring-accent"
            />
            <span className="text-sm text-ring-primary/60">
              I agree to the{" "}
              <a href="#" className="text-blue-600 hover:underline">
                Terms of Service
              </a>{" "}
              and{" "}
              <a href="#" className="text-blue-600 hover:underline">
                Privacy Policy
              </a>
            </span>
          </label>
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="flex gap-4">
        {currentStep !== "shipping" && (
          <button
            type="button"
            onClick={goToPrevStep}
            className="flex items-center gap-2 rounded-lg border border-ring-primary/10 px-6 py-3.5 text-sm font-medium text-ring-primary/70 transition-colors hover:bg-ring-background"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
        )}

        <SubmitButton
          ref={buttonRef}
          isLoading={isSubmitting}
          className="flex-1"
        >
          {currentStep === "review" ? "Place Order" : "Continue"}
        </SubmitButton>
      </div>
    </form>
  );
}
