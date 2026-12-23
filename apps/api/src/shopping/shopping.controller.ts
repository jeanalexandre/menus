import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentSession, type Session } from '../auth/session.js';
import { ChecksDto, ShoppingListDto } from './shopping.dto.js';
import { ShoppingService } from './shopping.service.js';

@ApiTags('shopping')
@Controller()
export class ShoppingController {
  constructor(private readonly shopping: ShoppingService) {}

  @Get('shopping-lists/:weekStart')
  @ApiOkResponse({ type: ShoppingListDto })
  @ApiBadRequestResponse({ description: 'The date is not a Monday.' })
  list(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
  ): Promise<ShoppingListDto> {
    return this.shopping.getList(session.householdId, weekStart);
  }

  @Put('shopping-lists/:weekStart/checks')
  @ApiOkResponse({
    type: ShoppingListDto,
    description: 'Records checks, the latest of each item winning, and returns the list.',
  })
  checks(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
    @Body() body: ChecksDto,
  ): Promise<ShoppingListDto> {
    return this.shopping.applyChecks(session.householdId, weekStart, body.checks);
  }
}
