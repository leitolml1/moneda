import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service.js';

const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

export type NotificationType =
  | 'OPPORTUNITY_STRONG'
  | 'VOLUME_SPIKE'
  | 'BREAKOUT'
  | 'RISK_CONDITION'
  | 'OPPORTUNITY_INVALIDATED';

interface CreateNotificationInput {
  userId?: string;
  type: NotificationType;
  title: string;
  message: string;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createNotification(input: CreateNotificationInput) {
    const userId = input.userId ?? DEFAULT_USER_ID;

    const notification = await this.prisma.notification.create({
      data: {
        userId,
        type: input.type as any,
        title: input.title,
        message: input.message,
      },
    });

    this.logger.log(`Notification created: ${input.type} - ${input.title}`);
    return notification;
  }

  async getNotifications(userId: string = DEFAULT_USER_ID, unreadOnly = false) {
    return this.prisma.notification.findMany({
      where: {
        userId,
        ...(unreadOnly ? { read: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getUnreadCount(userId: string = DEFAULT_USER_ID) {
    return this.prisma.notification.count({
      where: { userId, read: false },
    });
  }

  async markAsRead(notificationId: string, userId: string = DEFAULT_USER_ID) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      throw new NotFoundException({ code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found' });
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { read: true },
    });
  }

  async markAllAsRead(userId: string = DEFAULT_USER_ID) {
    return this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
  }
}
