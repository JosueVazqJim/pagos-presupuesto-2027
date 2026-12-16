-- Tarjeta del proveedor para transferencias a tarjeta de débito.
-- El número se guarda cifrado (AES-256-GCM, llave en CARD_ENCRYPTION_KEY) y aparte sus
-- últimos 4 dígitos para mostrarlo enmascarado sin descifrar.

-- AlterTable
ALTER TABLE "suppliers" ADD COLUMN     "card_last4" CHAR(4),
ADD COLUMN     "card_number_encrypted" TEXT;

-- Las dos columnas van juntas: o hay tarjeta completa (cifrada + últimos 4) o no hay ninguna.
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_card_complete_check"
  CHECK (("card_number_encrypted" IS NULL) = ("card_last4" IS NULL));

-- Los últimos 4 son siempre dígitos, y el cifrado siempre lleva el prefijo de versión.
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_card_last4_check"
  CHECK ("card_last4" ~ '^[0-9]{4}$');
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_card_number_encrypted_check"
  CHECK ("card_number_encrypted" LIKE 'v1.%');
