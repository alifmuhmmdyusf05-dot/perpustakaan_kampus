-- CreateTable
CREATE TABLE `Faculty` (
    `id` VARCHAR(30) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Faculty_code_key`(`code`),
    INDEX `Faculty_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StudyProgram` (
    `id` VARCHAR(30) NOT NULL,
    `facultyId` VARCHAR(30) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `degreeLevel` VARCHAR(20) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `StudyProgram_code_key`(`code`),
    INDEX `StudyProgram_facultyId_isActive_idx`(`facultyId`, `isActive`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(30) NOT NULL,
    `fullName` VARCHAR(160) NOT NULL,
    `email` VARCHAR(190) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `phone` VARCHAR(24) NULL,
    `role` ENUM('MAHASISWA', 'DOSEN', 'ADMIN') NOT NULL,
    `accountStatus` ENUM('PENDING', 'ACTIVE', 'SUSPENDED', 'DISABLED') NOT NULL DEFAULT 'PENDING',
    `facultyId` VARCHAR(30) NULL,
    `studyProgramId` VARCHAR(30) NULL,
    `cohortYear` SMALLINT NULL,
    `studentNumber` VARCHAR(40) NULL,
    `employeeNumber` VARCHAR(40) NULL,
    `mustChangePassword` BOOLEAN NOT NULL DEFAULT false,
    `emailVerifiedAt` DATETIME(3) NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    UNIQUE INDEX `User_studentNumber_key`(`studentNumber`),
    UNIQUE INDEX `User_employeeNumber_key`(`employeeNumber`),
    INDEX `User_role_accountStatus_idx`(`role`, `accountStatus`),
    INDEX `User_facultyId_role_accountStatus_idx`(`facultyId`, `role`, `accountStatus`),
    INDEX `User_studyProgramId_cohortYear_idx`(`studyProgramId`, `cohortYear`),
    INDEX `User_fullName_idx`(`fullName`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Book` (
    `id` VARCHAR(30) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `authors` JSON NOT NULL,
    `isbn` VARCHAR(20) NULL,
    `publisher` VARCHAR(160) NULL,
    `publishedYear` SMALLINT NULL,
    `description` TEXT NULL,
    `coverUrl` VARCHAR(500) NULL,
    `price` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `archivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Book_isbn_key`(`isbn`),
    INDEX `Book_isActive_title_idx`(`isActive`, `title`(191)),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Category` (
    `id` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `description` VARCHAR(500) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Category_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BookCategory` (
    `bookId` VARCHAR(30) NOT NULL,
    `categoryId` VARCHAR(30) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `BookCategory_categoryId_bookId_idx`(`categoryId`, `bookId`),
    PRIMARY KEY (`bookId`, `categoryId`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BookCopy` (
    `id` VARCHAR(30) NOT NULL,
    `bookId` VARCHAR(30) NOT NULL,
    `inventoryCode` VARCHAR(64) NOT NULL,
    `status` ENUM('AVAILABLE', 'BORROWED', 'REPAIR', 'LOST', 'ARCHIVED') NOT NULL DEFAULT 'AVAILABLE',
    `conditionNote` VARCHAR(500) NULL,
    `acquiredAt` DATE NULL,
    `archivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `BookCopy_inventoryCode_key`(`inventoryCode`),
    INDEX `BookCopy_bookId_status_idx`(`bookId`, `status`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Loan` (
    `id` VARCHAR(30) NOT NULL,
    `transactionCode` VARCHAR(40) NOT NULL,
    `bookCopyId` VARCHAR(30) NOT NULL,
    `bookIdSnapshot` VARCHAR(30) NOT NULL,
    `bookTitleSnapshot` VARCHAR(255) NOT NULL,
    `bookCategoryIdSnapshot` VARCHAR(30) NULL,
    `bookCategoryNameSnapshot` VARCHAR(100) NULL,
    `inventoryCodeSnapshot` VARCHAR(64) NOT NULL,
    `bookPriceAtCheckout` DECIMAL(12, 2) NOT NULL,
    `borrowerId` VARCHAR(30) NOT NULL,
    `borrowerNameSnapshot` VARCHAR(160) NOT NULL,
    `borrowerRoleSnapshot` ENUM('MAHASISWA', 'DOSEN', 'ADMIN') NOT NULL,
    `facultyIdSnapshot` VARCHAR(30) NULL,
    `facultyNameSnapshot` VARCHAR(160) NULL,
    `studyProgramIdSnapshot` VARCHAR(30) NULL,
    `studyProgramNameSnapshot` VARCHAR(160) NULL,
    `cohortYearSnapshot` SMALLINT NULL,
    `borrowedByAdminId` VARCHAR(30) NOT NULL,
    `borrowedByAdminNameSnapshot` VARCHAR(160) NOT NULL,
    `returnedByAdminId` VARCHAR(30) NULL,
    `returnedByAdminNameSnapshot` VARCHAR(160) NULL,
    `borrowedAt` DATETIME(3) NOT NULL,
    `borrowedLocalDate` DATE NOT NULL,
    `dueDate` DATE NULL,
    `returnedAt` DATETIME(3) NULL,
    `returnedLocalDate` DATE NULL,
    `status` ENUM('BORROWED', 'OVERDUE', 'RETURNED') NOT NULL DEFAULT 'BORROWED',
    `returnCondition` ENUM('GOOD', 'LIGHT_1', 'LIGHT_2', 'LIGHT_3', 'MODERATE_1', 'MODERATE_2', 'SEVERE', 'LOST') NULL,
    `conditionNotes` VARCHAR(1000) NULL,
    `lostResolution` ENUM('FINE', 'REPLACEMENT') NULL,
    `lateDays` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `lateFineAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `damageRate` DECIMAL(5, 4) NOT NULL DEFAULT 0,
    `damageFineBeforeDispensation` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `damageFineAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `totalFineAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `dispensationStatus` ENUM('APPROVED', 'REJECTED') NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Loan_transactionCode_key`(`transactionCode`),
    INDEX `Loan_borrowerId_borrowedAt_idx`(`borrowerId`, `borrowedAt`),
    INDEX `Loan_status_dueDate_idx`(`status`, `dueDate`),
    INDEX `Loan_borrowedLocalDate_status_idx`(`borrowedLocalDate`, `status`),
    INDEX `Loan_facultyIdSnapshot_borrowedLocalDate_idx`(`facultyIdSnapshot`, `borrowedLocalDate`),
    INDEX `Loan_borrowedByAdminId_borrowedAt_idx`(`borrowedByAdminId`, `borrowedAt`),
    INDEX `Loan_bookIdSnapshot_borrowedAt_idx`(`bookIdSnapshot`, `borrowedAt`),
    INDEX `Loan_cohortYearSnapshot_borrowedLocalDate_idx`(`cohortYearSnapshot`, `borrowedLocalDate`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Dispensation` (
    `id` VARCHAR(30) NOT NULL,
    `loanId` VARCHAR(30) NOT NULL,
    `status` ENUM('APPROVED', 'REJECTED') NOT NULL,
    `reason` VARCHAR(1000) NOT NULL,
    `requestedAmount` DECIMAL(12, 2) NOT NULL,
    `approvedAmount` DECIMAL(12, 2) NOT NULL,
    `approvedByAdminId` VARCHAR(30) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `decidedAt` DATETIME(3) NULL,

    INDEX `Dispensation_loanId_createdAt_idx`(`loanId`, `createdAt`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RefreshSession` (
    `id` VARCHAR(30) NOT NULL,
    `userId` VARCHAR(30) NOT NULL,
    `tokenHash` VARCHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `rotatedFromId` VARCHAR(30) NULL,
    `userAgentHash` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastUsedAt` DATETIME(3) NULL,

    UNIQUE INDEX `RefreshSession_tokenHash_key`(`tokenHash`),
    INDEX `RefreshSession_userId_revokedAt_idx`(`userId`, `revokedAt`),
    INDEX `RefreshSession_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PasswordResetToken` (
    `id` VARCHAR(30) NOT NULL,
    `userId` VARCHAR(30) NOT NULL,
    `tokenHash` VARCHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PasswordResetToken_tokenHash_key`(`tokenHash`),
    INDEX `PasswordResetToken_userId_idx`(`userId`),
    INDEX `PasswordResetToken_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailVerificationToken` (
    `id` VARCHAR(30) NOT NULL,
    `userId` VARCHAR(30) NOT NULL,
    `tokenHash` VARCHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `EmailVerificationToken_tokenHash_key`(`tokenHash`),
    INDEX `EmailVerificationToken_userId_idx`(`userId`),
    INDEX `EmailVerificationToken_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VisitEvent` (
    `id` VARCHAR(30) NOT NULL,
    `visitorSessionHash` CHAR(64) NOT NULL,
    `localDate` DATE NOT NULL,
    `pathGroup` VARCHAR(40) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `VisitEvent_localDate_idx`(`localDate`),
    UNIQUE INDEX `VisitEvent_visitorSessionHash_localDate_key`(`visitorSessionHash`, `localDate`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(30) NOT NULL,
    `actorUserId` VARCHAR(30) NULL,
    `actorType` ENUM('USER', 'SYSTEM') NOT NULL DEFAULT 'USER',
    `actorRole` ENUM('MAHASISWA', 'DOSEN', 'ADMIN') NULL,
    `action` VARCHAR(80) NOT NULL,
    `entityType` VARCHAR(60) NOT NULL,
    `entityId` VARCHAR(30) NOT NULL,
    `beforeJson` JSON NULL,
    `afterJson` JSON NULL,
    `reason` VARCHAR(1000) NULL,
    `requestId` VARCHAR(80) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_entityType_entityId_createdAt_idx`(`entityType`, `entityId`, `createdAt`),
    INDEX `AuditLog_actorUserId_createdAt_idx`(`actorUserId`, `createdAt`),
    INDEX `AuditLog_action_createdAt_idx`(`action`, `createdAt`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IdempotencyKey` (
    `id` VARCHAR(30) NOT NULL,
    `key` VARCHAR(128) NOT NULL,
    `scope` VARCHAR(120) NOT NULL,
    `requestHash` VARCHAR(64) NOT NULL,
    `responsePayload` JSON NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `IdempotencyKey_expiresAt_idx`(`expiresAt`),
    UNIQUE INDEX `IdempotencyKey_scope_key_key`(`scope`, `key`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `StudyProgram` ADD CONSTRAINT `StudyProgram_facultyId_fkey` FOREIGN KEY (`facultyId`) REFERENCES `Faculty`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_facultyId_fkey` FOREIGN KEY (`facultyId`) REFERENCES `Faculty`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_studyProgramId_fkey` FOREIGN KEY (`studyProgramId`) REFERENCES `StudyProgram`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BookCategory` ADD CONSTRAINT `BookCategory_bookId_fkey` FOREIGN KEY (`bookId`) REFERENCES `Book`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BookCategory` ADD CONSTRAINT `BookCategory_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BookCopy` ADD CONSTRAINT `BookCopy_bookId_fkey` FOREIGN KEY (`bookId`) REFERENCES `Book`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Loan` ADD CONSTRAINT `Loan_bookCopyId_fkey` FOREIGN KEY (`bookCopyId`) REFERENCES `BookCopy`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Loan` ADD CONSTRAINT `Loan_bookCategoryIdSnapshot_fkey` FOREIGN KEY (`bookCategoryIdSnapshot`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Loan` ADD CONSTRAINT `Loan_borrowerId_fkey` FOREIGN KEY (`borrowerId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Loan` ADD CONSTRAINT `Loan_borrowedByAdminId_fkey` FOREIGN KEY (`borrowedByAdminId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Loan` ADD CONSTRAINT `Loan_returnedByAdminId_fkey` FOREIGN KEY (`returnedByAdminId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Dispensation` ADD CONSTRAINT `Dispensation_loanId_fkey` FOREIGN KEY (`loanId`) REFERENCES `Loan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Dispensation` ADD CONSTRAINT `Dispensation_approvedByAdminId_fkey` FOREIGN KEY (`approvedByAdminId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RefreshSession` ADD CONSTRAINT `RefreshSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RefreshSession` ADD CONSTRAINT `RefreshSession_rotatedFromId_fkey` FOREIGN KEY (`rotatedFromId`) REFERENCES `RefreshSession`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PasswordResetToken` ADD CONSTRAINT `PasswordResetToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailVerificationToken` ADD CONSTRAINT `EmailVerificationToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AuditLog actorRole wajib untuk actorType USER
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_actorRole_check` CHECK (`actorType` = 'SYSTEM' OR `actorRole` IS NOT NULL);
