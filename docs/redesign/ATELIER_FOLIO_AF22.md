# Atelier Folio V3 · AF2.2 Order Folio

Review & Pay uses the V2 checkout shell and persistent receipt. The Review heading and subtitle introduce the review action. Contact and receiving information sit side by side on desktop and stack on narrow screens. Only supplied contact values appear. The Phone OTP badge describes the development verification, while guest production email uses its existing verified status. Missing store contact data no longer occupies the review. The Details form retains its existing fallback.

The payment schedule groups the first deposit and estimated balance in one section adjacent to the existing bank transfer method. Development values come from the same AF2.1 preview model as the compact receipt and full bill, including the delivery fee in the preview balance. Actual order estimates use the same quote-derived 30% helper shared with the receipt. When the quote has no eligible deposit, Review uses the existing confirmation boundary and shows no inferred payable value. The right-column estimate does not initiate or confirm a payment.

Edit contact and Edit receiving use the existing stage transition and section focus targets. They retain entered values, chosen address and valid verification. The previous phone change invalidation, address proof expiry, price conflict, account/guest authorization and order retry behavior remain in the submit handler. The shared checkout footer retains the same form ID and submit action.

## Files

`components/cart/checkout-review-details.tsx` renders the review groups. `checkout-frame.tsx` supplies the stage heading and `checkout.module.css` handles the responsive columns and schedule. `cart-place-order.tsx` supplies receiving and payment presentation values. `checkout-summary.tsx` shares the estimator in `lib/catalog/cart-checkout-quote.ts`. The phase reuses PriceAmount, FolioBill, the existing verification badges, PayOS payment path and the checkout action footer.

## Browser verification

The synthetic preview passed at 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 390 × 844 and 360 × 800 with reduced motion. It used two configurations of the same template. Edit contact restored the selected input and kept the phone value. At 390 px a changed phone cleared verification and required a new code. Edit receiving preserved store pickup or the selected delivery address. Returning to Review preserved the estimated order total and matched the receipt's first deposit and balance. The simulated payment made zero production order or payment writes. [Preview results](../../coverage/atelier-folio-af22/preview-results.json)

[Desktop Review](../../coverage/atelier-folio-af22/review-1440.png) · [Laptop Review](../../coverage/atelier-folio-af22/review-1280.png) · [Mobile Review](../../coverage/atelier-folio-af22/review-390.png) · [Narrow Review](../../coverage/atelier-folio-af22/review-360.png)

The production-mode fixture passed the same six viewports with one intercepted order placement and payment attempt per run and retained the verified completion on reload. Focused ESLint, 693 repository tests and the Webpack production build with its TypeScript check passed. [Production fixture log](../../coverage/atelier-folio-af22/production-browser.log) · [Build log](../../coverage/atelier-folio-af22/build.log) · [Test log](../../coverage/atelier-folio-af22/test.log)

Live delivery scheduling, applicable shipping charges and official payment terms continue to depend on Operations and Commerce. The fixture verified routing, presentation and submission boundaries with synthetic data.
