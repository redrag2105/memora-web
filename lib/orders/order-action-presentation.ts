/**
 * An order can have more than one live task. These flags only arrange controls
 * that have already been offered by the order, quote or payment contracts.
 */
export function orderActionPresentation({ quote, payment, handover }: {
  quote: boolean; payment: boolean; handover: boolean;
}) {
  return {
    paymentPrimary: payment && !quote,
    handoverFirst: handover && !quote && !payment,
  };
}
