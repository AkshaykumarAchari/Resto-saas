export function calculateDynamicTotal(subtotal: number, discount: number, billingConfig: any) {
  const taxSettings = billingConfig?.taxSettings ?? {
    gstMode: 'exclusive',
    defaultGstRate: 5,
    applyServiceCharge: false,
    serviceChargePct: 0,
  };
  const extraConfig = billingConfig?.extraCharges ?? {
    packingFee: 0,
    deliveryFee: 0,
  };

  const { gstMode, defaultGstRate, applyServiceCharge, serviceChargePct } = taxSettings;
  const { packingFee, deliveryFee } = extraConfig;

  const taxableAmount = subtotal - discount;
  const serviceCharge = applyServiceCharge ? taxableAmount * (serviceChargePct / 100) : 0;

  let gstAmount = 0;
  if (gstMode === 'exclusive') {
    gstAmount = (taxableAmount + serviceCharge) * (defaultGstRate / 100);
  }

  const totalExtraCharges = packingFee + deliveryFee;
  const grandTotalRaw = taxableAmount + serviceCharge + gstAmount + totalExtraCharges;
  const finalTotal = Math.round(grandTotalRaw);
  const roundOff = finalTotal - grandTotalRaw;

  return {
    subtotal,
    discount,
    taxableAmount,
    serviceCharge,
    gstAmount,
    packingFee,
    deliveryFee,
    totalExtraCharges,
    grandTotalRaw,
    roundOff,
    finalTotal,
    taxesAndFees: serviceCharge + gstAmount + totalExtraCharges,
  };
}
