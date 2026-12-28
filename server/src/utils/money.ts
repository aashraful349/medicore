import { Prisma } from '@prisma/client';

export type MoneyInput = Prisma.Decimal | string | number;

const ZERO = new Prisma.Decimal('0.00');

export function toDecimal(value: MoneyInput): Prisma.Decimal {
  return new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function zeroMoney(): Prisma.Decimal {
  return ZERO;
}

export function addMoney(a: MoneyInput, b: MoneyInput): Prisma.Decimal {
  return toDecimal(a).plus(toDecimal(b)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function subMoney(a: MoneyInput, b: MoneyInput): Prisma.Decimal {
  return toDecimal(a).minus(toDecimal(b)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function mulMoney(amount: MoneyInput, quantity: number): Prisma.Decimal {
  return toDecimal(amount).times(quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function sumMoney(values: MoneyInput[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>((acc, val) => acc.plus(toDecimal(val)), ZERO)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function compareMoney(a: MoneyInput, b: MoneyInput): number {
  return toDecimal(a).comparedTo(toDecimal(b));
}

export function isGreaterThan(a: MoneyInput, b: MoneyInput): boolean {
  return compareMoney(a, b) > 0;
}

export function isLessThan(a: MoneyInput, b: MoneyInput): boolean {
  return compareMoney(a, b) < 0;
}

export function isZeroMoney(a: MoneyInput): boolean {
  return compareMoney(a, ZERO) === 0;
}
