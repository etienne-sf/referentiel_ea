-- CreateTable
CREATE TABLE "capability" (
    "sys_id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "parent_id" TEXT,
    "sys_created_on" TIMESTAMP(3) NOT NULL,
    "sys_created_by" TEXT,
    "sys_updated_on" TIMESTAMP(3) NOT NULL,
    "sys_updated_by" TEXT,
    "sys_mod_count" INTEGER NOT NULL,

    CONSTRAINT "capability_pkey" PRIMARY KEY ("sys_id")
);

-- CreateTable
CREATE TABLE "application_capability" (
    "sys_id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "capability_id" TEXT NOT NULL,
    "sys_created_on" TIMESTAMP(3) NOT NULL,
    "sys_created_by" TEXT,
    "sys_updated_on" TIMESTAMP(3) NOT NULL,
    "sys_updated_by" TEXT,
    "sys_mod_count" INTEGER NOT NULL,

    CONSTRAINT "application_capability_pkey" PRIMARY KEY ("sys_id")
);

-- CreateTable
CREATE TABLE "sys_number" (
    "prefix" TEXT NOT NULL,
    "next" INTEGER NOT NULL,

    CONSTRAINT "sys_number_pkey" PRIMARY KEY ("prefix")
);

-- CreateIndex
CREATE UNIQUE INDEX "capability_number_key" ON "capability"("number");

-- CreateIndex
CREATE UNIQUE INDEX "application_capability_application_id_capability_id_key" ON "application_capability"("application_id", "capability_id");

-- AddForeignKey
ALTER TABLE "capability" ADD CONSTRAINT "capability_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "capability"("sys_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "application_capability" ADD CONSTRAINT "application_capability_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_capability" ADD CONSTRAINT "application_capability_capability_id_fkey" FOREIGN KEY ("capability_id") REFERENCES "capability"("sys_id") ON DELETE CASCADE ON UPDATE CASCADE;
