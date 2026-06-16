import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MessageType } from '@visacrm/shared';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const authHeader = client.handshake.auth?.token || client.handshake.headers?.authorization || client.handshake.query?.token;
      if (!authHeader) {
        client.disconnect();
        return;
      }

      const token = (typeof authHeader === 'string' && authHeader.startsWith('Bearer '))
        ? authHeader.substring(7)
        : authHeader as string;
        
      const secret = this.configService.get<string>('JWT_SECRET');
      
      const payload = this.jwtService.verify(token, { secret });
      
      client.data.userId = payload.sub || payload.userId;
      client.data.tenantId = payload.tenantId;
      
      // Join user to their personal room for direct notification signals
      client.join(`user_${client.data.userId}`);
    } catch (err) {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    // Socket disconnected
  }

  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody('roomId') roomId: string,
  ) {
    const userId = client.data.userId;
    const tenantId = client.data.tenantId;

    if (!userId || !tenantId) {
      return { status: 'error', message: 'Unauthorized client' };
    }

    const hasAccess = await this.chatService.validateRoomAccess(roomId, userId, tenantId);
    if (!hasAccess) {
      return { status: 'error', message: 'Access denied to join this room' };
    }

    client.join(roomId);
    return { status: 'joined', roomId };
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string; content: string; type?: MessageType; fileName?: string; fileKey?: string },
  ) {
    const senderId = client.data.userId;
    const { roomId, content, type, fileName, fileKey } = payload;

    const message = await this.chatService.sendMessage(
      roomId,
      senderId,
      content,
      type || MessageType.TEXT,
      fileName,
      fileKey
    );

    // Broadcast the message back to all users inside the room channel
    this.server.to(roomId).emit('message_received', message);
    
    return message;
  }

  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string; isTyping: boolean },
  ) {
    const userId = client.data.userId;
    const { roomId, isTyping } = payload;
    
    // Broadcast typing state to other room members
    client.to(roomId).emit('typing_status', { roomId, userId, isTyping });
  }
}
