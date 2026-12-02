-- CreateEnum
CREATE TYPE "TasteProfileKind" AS ENUM ('CLASSICO', 'EQUILIBRADO', 'FRUTADO', 'EXPLORADOR');

-- CreateEnum
CREATE TYPE "FlavorFamily" AS ENUM ('CHOCOLATE', 'CARAMELO', 'CASTANHAS', 'FRUTAS_VERMELHAS', 'CITRICOS', 'FLORAL');

-- CreateEnum
CREATE TYPE "Grind" AS ENUM ('GRAOS', 'GROSSA', 'MEDIA', 'MEDIA_FINA', 'FINA');

-- CreateEnum
CREATE TYPE "PlanCode" AS ENUM ('LITE', 'PRO', 'MAX');

-- CreateEnum
CREATE TYPE "TasteProfileSource" AS ENUM ('QUESTIONARIO', 'EDICAO');

-- CreateTable
CREATE TABLE "taste_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "quiz_version" INTEGER NOT NULL,
    "source" "TasteProfileSource" NOT NULL,
    "profile" "TasteProfileKind" NOT NULL,
    "answers" JSONB NOT NULL,
    "vector" JSONB NOT NULL,
    "grind" "Grind" NOT NULL,
    "suggested_plan" "PlanCode" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "taste_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "taste_exclusions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family" "FlavorFamily" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "taste_exclusions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "taste_profiles_user_id_revision_key" ON "taste_profiles"("user_id", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "taste_exclusions_user_id_family_key" ON "taste_exclusions"("user_id", "family");

-- AddForeignKey
ALTER TABLE "taste_profiles" ADD CONSTRAINT "taste_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taste_exclusions" ADD CONSTRAINT "taste_exclusions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
