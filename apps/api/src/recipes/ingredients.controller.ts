import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { PhotoSize } from '../photos/photo-store.js';
import { PhotoStore } from '../photos/photo-store.js';
import { photoInterceptor, refuseInvalidPhoto, uploadedFile } from '../photos/upload.js';
import { CreateIngredientDto, IngredientDto } from './ingredient.dto.js';
import { IngredientsService } from './ingredients.service.js';
import { PhotoSizeQuery } from './photo-size.query.js';

@ApiTags('ingredients')
@Controller('ingredients')
export class IngredientsController {
  constructor(
    private readonly ingredients: IngredientsService,
    private readonly photos: PhotoStore,
  ) {}

  @Get()
  @ApiQuery({ name: 'q', required: false, description: 'Part of the name, any case or accents.' })
  @ApiOkResponse({ type: [IngredientDto] })
  search(@Query('q') q?: string): Promise<IngredientDto[]> {
    return this.ingredients.search(q);
  }

  @Post()
  @ApiCreatedResponse({ type: IngredientDto })
  @ApiConflictResponse({ description: 'The name is taken; `existing` carries the ingredient.' })
  create(@Body() body: CreateIngredientDto): Promise<IngredientDto> {
    return this.ingredients.create(body.name, body.aisle);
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
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<void> {
    await refuseInvalidPhoto(() => this.ingredients.setPhoto(id, uploadedFile(file)));
  }

  @Get(':id/photo')
  @ApiOkResponse({ description: 'WebP image.' })
  async photo(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PhotoSizeQuery,
    @Res() response: Response,
  ): Promise<void> {
    const ingredient = await this.ingredients.get(id);
    if (!ingredient.hasPhoto) throw new NotFoundException('No photo.');
    const size: PhotoSize = query.size ?? 'thumb';
    response.setHeader('Cache-Control', 'private, no-cache');
    response.sendFile(this.photos.path('ingredients', id, size));
  }
}
