-- Poradniki Liderów (moduł academy, ADR-012 część darmowa). Wyłącznie DODAJE: nowe tabele i jedna wartość na końcu enuma.
-- AlterTable
ALTER TABLE `uploaded_files` MODIFY `kind` ENUM('AVATAR', 'PORTFOLIO', 'LISTING', 'SOCIAL', 'ORDER', 'ACADEMY') NOT NULL;

-- CreateTable
CREATE TABLE `guides` (
    `id` VARCHAR(191) NOT NULL,
    `authorUserId` VARCHAR(191) NOT NULL,
    `industryId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `summary` TEXT NOT NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PUBLISHED', 'HIDDEN') NOT NULL DEFAULT 'DRAFT',
    `moderatorNote` TEXT NULL,
    `hiddenAt` DATETIME(3) NULL,
    `submittedAt` DATETIME(3) NULL,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `guides_slug_key`(`slug`),
    INDEX `guides_status_publishedAt_idx`(`status`, `publishedAt`),
    INDEX `guides_authorUserId_idx`(`authorUserId`),
    FULLTEXT INDEX `guides_title_summary_idx`(`title`, `summary`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `guide_lessons` (
    `id` VARCHAR(191) NOT NULL,
    `guideId` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `body` TEXT NOT NULL,

    UNIQUE INDEX `guide_lessons_guideId_position_key`(`guideId`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `guide_lesson_images` (
    `id` VARCHAR(191) NOT NULL,
    `lessonId` VARCHAR(191) NOT NULL,
    `fileId` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,

    INDEX `guide_lesson_images_lessonId_idx`(`lessonId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `guides` ADD CONSTRAINT `guides_industryId_fkey` FOREIGN KEY (`industryId`) REFERENCES `industries`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `guide_lessons` ADD CONSTRAINT `guide_lessons_guideId_fkey` FOREIGN KEY (`guideId`) REFERENCES `guides`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `guide_lesson_images` ADD CONSTRAINT `guide_lesson_images_lessonId_fkey` FOREIGN KEY (`lessonId`) REFERENCES `guide_lessons`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

