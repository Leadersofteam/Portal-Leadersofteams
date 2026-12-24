-- AlterTable
ALTER TABLE `leader_profiles` ADD COLUMN `orderAlertsOptOutAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `city` VARCHAR(80) NULL,
    ADD COLUMN `deadlineAt` DATETIME(3) NULL,
    ADD COLUMN `workMode` ENUM('REMOTE', 'ONSITE', 'HYBRID') NULL;

-- AlterTable
ALTER TABLE `uploaded_files` MODIFY `kind` ENUM('AVATAR', 'PORTFOLIO', 'LISTING', 'SOCIAL', 'ORDER') NOT NULL;

-- CreateTable
CREATE TABLE `order_invitations` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `leaderProfileId` VARCHAR(191) NOT NULL,
    `invitedByUserId` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'DECLINED') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `respondedAt` DATETIME(3) NULL,

    INDEX `order_invitations_leaderProfileId_status_createdAt_idx`(`leaderProfileId`, `status`, `createdAt`),
    UNIQUE INDEX `order_invitations_orderId_leaderProfileId_key`(`orderId`, `leaderProfileId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_attachments` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `fileId` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,

    INDEX `order_attachments_orderId_position_idx`(`orderId`, `position`),
    UNIQUE INDEX `order_attachments_orderId_fileId_key`(`orderId`, `fileId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `order_invitations` ADD CONSTRAINT `order_invitations_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_invitations` ADD CONSTRAINT `order_invitations_leaderProfileId_fkey` FOREIGN KEY (`leaderProfileId`) REFERENCES `leader_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_attachments` ADD CONSTRAINT `order_attachments_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_attachments` ADD CONSTRAINT `order_attachments_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `uploaded_files`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

