import {
  CanActivate, ExecutionContext, Injectable,
  UnauthorizedException, ServiceUnavailableException,
} from '@nestjs/common';

@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];

    if (!authHeader) {
      throw new UnauthorizedException('Chưa cung cấp Token truy cập!');
    }

    // Gọi sang Auth Service (BTH2) để xác thực token
    const res = await fetch('http://localhost:3000/auth', {
      headers: { Authorization: authHeader },
    }).catch(() => null);

    if (!res) {
      throw new ServiceUnavailableException('Không kết nối được Auth Service (cổng 3000)');
    }
    if (!res.ok) {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn!');
    }
    return true;
  }
}