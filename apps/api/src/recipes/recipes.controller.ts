import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { RECIPE_TYPES, type RecipeType } from '@menus/shared';
import type { Response } from 'express';
import { CurrentSession, type Session } from '../auth/session.js';
import { PhotoStore, type PhotoSize } from '../photos/photo-store.js';
import { photoInterceptor, refuseInvalidPhoto, uploadedFile } from '../photos/upload.js';
import { PhotoSizeQuery } from './photo-size.query.js';
import { RecipeDto, RecipeInputDto, RecipeSummaryDto, toDraft } from './recipe.dto.js';
import { RecipesService } from './recipes.service.js';

class ListRecipesQuery {
  @ApiPropertyOptional({ description: 'Part of the name.' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ enum: RECIPE_TYPES })
  @IsOptional()
  @IsIn(RECIPE_TYPES)
  type?: RecipeType;
}

@ApiTags('recipes')
@Controller('recipes')
export class RecipesController {
  constructor(
    private readonly recipes: RecipesService,
    private readonly photos: PhotoStore,
  ) {}

  @Get()
  @ApiOkResponse({ type: [RecipeSummaryDto] })
  list(
    @CurrentSession() session: Session,
    @Query() query: ListRecipesQuery,
  ): Promise<RecipeSummaryDto[]> {
    return this.recipes.list(session.householdId, query);
  }

  @Post()
  @ApiCreatedResponse({ type: RecipeDto })
  create(@CurrentSession() session: Session, @Body() body: RecipeInputDto): Promise<RecipeDto> {
    return this.recipes.create(session.householdId, toDraft(body));
  }

  @Get(':id')
  @ApiOkResponse({ type: RecipeDto })
  @ApiNotFoundResponse()
  get(
    @CurrentSession() session: Session,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<RecipeDto> {
    return this.recipes.get(session.householdId, id);
  }

  @Put(':id')
  @ApiOkResponse({ type: RecipeDto })
  @ApiNotFoundResponse()
  update(
    @CurrentSession() session: Session,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RecipeInputDto,
  ): Promise<RecipeDto> {
    return this.recipes.update(session.householdId, id, toDraft(body));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@CurrentSession() session: Session, @Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.recipes.remove(session.householdId, id);
  }

  @Post(':id/photo')
  @HttpCode(204)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ApiNoContentResponse()
  @UseInterceptors(photoInterceptor())
  async setPhoto(
    @CurrentSession() session: Session,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<void> {
    await refuseInvalidPhoto(() =>
      this.recipes.setPhoto(session.householdId, id, uploadedFile(file)),
    );
  }

  @Get(':id/photo')
  @ApiOkResponse({ description: 'WebP image.' })
  @ApiNotFoundResponse()
  async photo(
    @CurrentSession() session: Session,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PhotoSizeQuery,
    @Res() response: Response,
  ): Promise<void> {
    const recipe = await this.recipes.get(session.householdId, id);
    if (!recipe.hasPhoto) throw new NotFoundException('No photo.');
    const size: PhotoSize = query.size ?? 'thumb';
    response.setHeader('Cache-Control', 'private, no-cache');
    response.sendFile(this.photos.path('recipes', id, size));
  }
}
