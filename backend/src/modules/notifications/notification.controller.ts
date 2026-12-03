import { Controller, Get, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { NotificationService } from './notification.service.js';

const markReadSchema = z.object({
  notificationId: z.string().uuid(),
});

@ApiTags('notifications')
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notifications: NotificationService) {}

  @Get()
  @ApiOperation({ summary: 'List user notifications' })
  async list() {
    const data = await this.notifications.getNotifications();
    return { data, unreadCount: await this.notifications.getUnreadCount() };
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count' })
  async unreadCount() {
    const count = await this.notifications.getUnreadCount();
    return { data: { count } };
  }

  @Patch(':notificationId/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markRead(
    @Param('notificationId') notificationId: string,
    @Body({ schema: markReadSchema }) body: z.infer<typeof markReadSchema>,
  ) {
    const id = body.notificationId ?? notificationId;
    await this.notifications.markAsRead(id);
    return { data: { ok: true } };
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllRead() {
    await this.notifications.markAllAsRead();
    return { data: { ok: true } };
  }
}
