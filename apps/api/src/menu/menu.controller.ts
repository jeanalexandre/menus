import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBadRequestResponse, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { DAYS_PER_WEEK, MEALS, type Meal } from '@menus/shared';
import { CurrentSession, type Session } from '../auth/session.js';
import {
  AddExtraDto,
  MenuUsesDto,
  MenuWeekDto,
  PreferencesDto,
  SetActiveDto,
  SetMealDto,
  SwapDto,
} from './menu.dto.js';
import { MenuService } from './menu.service.js';

@ApiTags('menu')
@Controller()
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @Get('menu-weeks/:weekStart')
  @ApiOkResponse({ type: MenuWeekDto })
  @ApiBadRequestResponse({ description: 'The date is not a Monday.' })
  week(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
  ): Promise<MenuWeekDto> {
    return this.menu.getWeek(session.householdId, weekStart);
  }

  @Put('menu-weeks/:weekStart/slots/:day/:meal')
  @ApiOkResponse({ type: MenuWeekDto, description: 'Turns a slot on or off.' })
  setActive(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
    @Param('day', ParseIntPipe) day: number,
    @Param('meal') meal: string,
    @Body() body: SetActiveDto,
  ): Promise<MenuWeekDto> {
    this.checkSlot(day, meal);
    return this.menu.setActive(session.householdId, weekStart, day, meal as Meal, body.active);
  }

  @Put('menu-weeks/:weekStart/slots/:day/:meal/meal')
  @ApiOkResponse({
    type: MenuWeekDto,
    description:
      'Puts a dish in a slot, changes its servings, or empties it. Rules never refuse it.',
  })
  @ApiBadRequestResponse({ description: 'The slot is off, or the recipe is not a dish.' })
  setMeal(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
    @Param('day', ParseIntPipe) day: number,
    @Param('meal') meal: string,
    @Body() body: SetMealDto,
  ): Promise<MenuWeekDto> {
    this.checkSlot(day, meal);
    return this.menu.setMeal(
      session.householdId,
      weekStart,
      day,
      meal as Meal,
      body.recipeId ?? null,
      body.servings,
    );
  }

  @Post('menu-weeks/:weekStart/swap')
  @ApiOkResponse({
    type: MenuWeekDto,
    description: 'Swaps the meals of two active slots; onto an empty one, the meal moves.',
  })
  @ApiBadRequestResponse({ description: 'One of the slots is off.' })
  swap(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
    @Body() body: SwapDto,
  ): Promise<MenuWeekDto> {
    return this.menu.swap(session.householdId, weekStart, body.from, body.to);
  }

  @Post('menu-weeks/:weekStart/proposal')
  @ApiCreatedResponse({
    type: MenuWeekDto,
    description: 'Fills every active slot, replacing the menu.',
  })
  propose(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
  ): Promise<MenuWeekDto> {
    return this.menu.propose(session.householdId, weekStart);
  }

  @Post('menu-weeks/:weekStart/extras')
  @ApiCreatedResponse({ type: MenuWeekDto })
  addExtra(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
    @Body() body: AddExtraDto,
  ): Promise<MenuWeekDto> {
    return this.menu.addExtra(session.householdId, weekStart, body.recipeId);
  }

  @Delete('menu-weeks/:weekStart/extras/:id')
  @ApiOkResponse({ type: MenuWeekDto })
  removeExtra(
    @CurrentSession() session: Session,
    @Param('weekStart') weekStart: string,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MenuWeekDto> {
    return this.menu.removeExtra(session.householdId, weekStart, id);
  }

  @Put('preferences')
  @ApiOkResponse({ type: PreferencesDto })
  setPreferences(
    @CurrentSession() session: Session,
    @Body() body: PreferencesDto,
  ): Promise<PreferencesDto> {
    return this.menu.setPreferences(session.householdId, body);
  }

  @Get('recipes/:id/menu-uses')
  @ApiOkResponse({ type: MenuUsesDto })
  uses(
    @CurrentSession() session: Session,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MenuUsesDto> {
    return this.menu.menuUses(session.householdId, id, new Date().toISOString().slice(0, 10));
  }

  private checkSlot(day: number, meal: string): void {
    if (day < 0 || day >= DAYS_PER_WEEK) throw new BadRequestException('Jour inconnu.');
    if (!(MEALS as readonly string[]).includes(meal))
      throw new BadRequestException('Repas inconnu.');
  }
}
