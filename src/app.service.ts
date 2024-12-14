import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getServiceInfo() {
    return {
      name: 'Service Desk API',
      version: '0.1.0',
    };
  }
}
