-- CreateTable
CREATE TABLE "application" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "statut" TEXT NOT NULL,
    "responsableMetier" TEXT NOT NULL,
    "descriptionCourte" TEXT,
    "criticiteMetier" TEXT,
    "techno" TEXT,
    "nombreUtilisateurs" TEXT,
    "urlProd" TEXT,
    "chefDeProjet" TEXT,

    CONSTRAINT "application_pkey" PRIMARY KEY ("id")
);
