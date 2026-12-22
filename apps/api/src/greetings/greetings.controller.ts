import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { GreetingDto } from './greeting.dto.js';
import { GreetingsService } from './greetings.service.js';

@ApiTags('greetings')
@Controller('greetings')
export class GreetingsController {
  constructor(private readonly greetings: GreetingsService) {}

  @Get()
  @ApiOkResponse({ type: [GreetingDto] })
  findAll(): Promise<GreetingDto[]> {
    return this.greetings.findAll();
  }
}
