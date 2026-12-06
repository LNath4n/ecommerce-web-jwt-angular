import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import {
  LucidePencil,
  LucideTrash2,
  LucideSearch,
  LucideChevronLeft,
  LucideChevronRight,
  LucideImageOff,
} from '@lucide/angular';
import {
  CategoryOptionResponse,
  CategoryRequest,
  ProductRequest,
  ProductType,
  PublicProductResponse,
} from '@core/models/producto/productoModels';
import {PageHero} from '../../../layout/page-hero/page-hero';

import { ProductosService } from '@core/services/producto/ProductosService';
import { ProductoAdminService } from '@core/services/admin/productoadminservice/ProductoAdminService';
import { AlertaService } from '@core/services/modals/ModalsService';
import { ComponenteConCambios } from '@core/guard/cambios-sin-guardar-guard';
import { switchMap, of, catchError, throwError } from 'rxjs';

type ProductFormControls = {
  sku: FormControl<string>;
  name: FormControl<string>;
  description: FormControl<string | null>;
  platform: FormControl<string | null>;
  type: FormControl<ProductType>;
  region: FormControl<string | null>;
  faceValue: FormControl<number | null>;
  currency: FormControl<string | null>;
  salePrice: FormControl<number>;
  costPrice: FormControl<number | null>;
  redemptionInstructions: FormControl<string | null>;
  active: FormControl<boolean>;
  categoryId: FormControl<number | null>;
};

@Component({
  imports: [
    FormsModule,
    ReactiveFormsModule,
    TranslatePipe,
    LucidePencil,
    LucideTrash2,
    LucideSearch,
    PageHero,
    LucideChevronLeft,
    LucideChevronRight,
    LucideImageOff,
  ],
  selector: 'app-administrar-productos',
  styleUrl: './administrar-productos.css',
  templateUrl: './administrar-productos.html',
})
export class AdministrarProductos implements OnInit, OnDestroy, ComponenteConCambios {
  private productosService = inject(ProductosService);
  private adminService = inject(ProductoAdminService);
  private alerta = inject(AlertaService);
  private translate = inject(TranslateService);

  productos = signal<PublicProductResponse[]>([]);
  categorias = signal<CategoryOptionResponse[]>([]);
  categoriaEditandoId = signal<number | null>(null);
  categoriaGuardando = signal(false);
  categoriaEliminandoId = signal<number | null>(null);
  readonly categoriaForm = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  private nombreCategoriaInicial = '';
  readonly tiposProducto: ProductType[] = [
    'GIFT_CARD',
    'CLAVE_JUEGO',
    'LICENCIA_SOFTWARE',
    'RECARGA',
    'SUSCRIPCION',
  ];
  editandoId = signal<number | null>(null);

  readonly productoForm = new FormGroup<ProductFormControls>({
    sku: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl<string | null>(null),
    platform: new FormControl<string | null>(null),
    type: new FormControl<ProductType>('GIFT_CARD', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    region: new FormControl<string | null>(null),
    faceValue: new FormControl<number | null>(null, Validators.min(0)),
    currency: new FormControl<string | null>(null, Validators.maxLength(3)),
    salePrice: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
    costPrice: new FormControl<number | null>(null, Validators.min(0)),
    redemptionInstructions: new FormControl<string | null>(null),
    active: new FormControl(true, { nonNullable: true }),
    categoryId: new FormControl<number | null>(null),
  });
  private inicial = JSON.stringify(this.productoForm.getRawValue());

  //  Imagen 
  private readonly maxBytesImagen = 5 * 1024 * 1024; // igual que spring.servlet.multipart.max-file-size
  archivoImagen: File | null = null;
  vistaPrevia = signal<string | null>(null); // URL actual del producto o blob local
  inputKey = signal(0);                      // cambia para recrear el <input type="file"> y limpiarlo
  private blobUrl: string | null = null;

  //  Búsqueda y paginación 
  private readonly tamanoPagina = 5;
  textoBusqueda = '';
  paginaActual = signal(0); // base 0
  totalPaginas = signal(1);
  // Ventana de 5 botones alrededor de la página actual
  paginas = computed(() => {
    const total = this.totalPaginas();
    const ventana = 5;
    let inicio = Math.max(0, this.paginaActual() - Math.floor(ventana / 2));
    const fin = Math.min(total, inicio + ventana);
    inicio = Math.max(0, fin - ventana);
    return Array.from({ length: fin - inicio }, (_, i) => inicio + i);
  });

  ngOnInit() {
    this.cargar();
    this.cargarCategorias();
  }

  cargarCategorias() {
    this.productosService.obtenerListaDeCategorias().subscribe({
      next: categorias => this.categorias.set(categorias),
      error: err => this.mostrarError(err, 'ADMIN_PRODUCTS.CATEGORIES_LOAD_ERROR'),
    });
  }

  ngOnDestroy() {
    this.liberarBlob();
  }

  cargar() {
    this.productosService
      .buscar({ q: this.textoBusqueda }, this.paginaActual(), this.tamanoPagina)
      .subscribe({
        next: res => {
          // Si se borro el último de la última página, retrocede una
          if (res.content.length === 0 && this.paginaActual() > 0) {
            this.irAPagina(this.paginaActual() - 1);
            return;
          }
          this.productos.set(res.content);
          this.totalPaginas.set(Math.max(res.totalPages, 1));
        },
        error: err => this.mostrarError(err, 'ADMIN_PRODUCTS.PRODUCTS_LOAD_ERROR'),
      });
  }

  limpiarBusqueda() {
    this.textoBusqueda = '';
    this.buscar();
  }

  buscar() {
    this.paginaActual.set(0);
    this.cargar();
  }

  irAPagina(pagina: number) {
    if (pagina < 0 || pagina >= this.totalPaginas()) return;
    this.paginaActual.set(pagina);
    this.cargar();
  }

  onArchivoSeleccionado(event: Event) {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null;

    if (archivo && !['image/jpeg', 'image/png'].includes(archivo.type)) {
      this.alerta.error(this.translate.instant('ADMIN_PRODUCTS.IMAGE_FORMAT_ERROR'));
      input.value = '';
      return;
    }
    if (archivo && archivo.size > this.maxBytesImagen) {
      this.alerta.error(this.translate.instant('ADMIN_PRODUCTS.IMAGE_SIZE_ERROR'));
      input.value = '';
      return;
    }

    this.liberarBlob();
    this.archivoImagen = archivo;
    if (archivo) {
      this.blobUrl = URL.createObjectURL(archivo);
      this.vistaPrevia.set(this.blobUrl);
    }
  }

  guardar() {
    if (this.productoForm.invalid) {
      this.productoForm.markAllAsTouched();
      return;
    }

    const id = this.editandoId();
    const archivo = this.archivoImagen;
    const request: ProductRequest = this.productoForm.getRawValue();

    const guardarDatos$ = id !== null
      ? this.adminService.editar(id, request)
      : this.adminService.crear(request);

    guardarDatos$.pipe(
      switchMap(producto => {
        if (!archivo) return of(null);

        return this.adminService.subirImagen(producto.id, archivo).pipe(
          catchError(err => {
            // El producto ya existe: pasa a modo edición para que reintentar no lo duplique
            this.editandoId.set(producto.id);
            this.inicial = JSON.stringify(this.productoForm.getRawValue());
            this.cargar();
            this.alerta.advertencia(this.translate.instant('ADMIN_PRODUCTS.IMAGE_UPLOAD_RETRY'));
            return throwError(() => err);
          })
        );
      })
    ).subscribe({
      next: () => {
        this.alerta.exito(this.translate.instant(
          id !== null ? 'ADMIN_PRODUCTS.UPDATE_SUCCESS' : 'ADMIN_PRODUCTS.CREATE_SUCCESS'
        ));
        this.cancelar();
        this.cargar();
      },
      error: err => this.mostrarError(err, 'ADMIN_PRODUCTS.SAVE_ERROR'),
    });
  }

  editar(p: PublicProductResponse) {
    this.adminService.obtener(p.id).subscribe({
      next: producto => {
        this.editandoId.set(producto.id);
        this.reiniciarForm({
          sku: producto.sku,
          name: producto.name,
          description: producto.description,
          platform: producto.platform,
          type: producto.type,
          region: producto.region,
          faceValue: producto.faceValue,
          currency: producto.currency,
          salePrice: producto.salePrice,
          costPrice: producto.costPrice,
          redemptionInstructions: producto.redemptionInstructions,
          active: producto.active,
          categoryId: producto.categoryId,
        });
        this.reiniciarImagen(producto.imageUrl);
      },
      error: err => this.mostrarError(err, 'ADMIN_PRODUCTS.PRODUCT_LOAD_ERROR'),
    });
  }

  borrar(id: number) {
    if (!confirm(this.translate.instant('ADMIN_PRODUCTS.DELETE_CONFIRM'))) return;
    this.adminService.borrar(id).subscribe({
      next: () => {
        this.alerta.exito(this.translate.instant('ADMIN_PRODUCTS.DELETE_SUCCESS'));
        if (this.editandoId() === id) this.cancelar();
        this.cargar();
      },
      error: err => this.mostrarError(err, 'ADMIN_PRODUCTS.DELETE_ERROR'),
    });
  }

  desactivar(id: number) {
    if (!confirm(this.translate.instant('ADMIN_PRODUCTS.DEACTIVATE_CONFIRM'))) return;
    this.adminService.desactivar(id).subscribe({
      next: () => {
        this.alerta.exito(this.translate.instant('ADMIN_PRODUCTS.DEACTIVATE_SUCCESS'));
        if (this.editandoId() === id) this.cancelar();
        this.cargar();
      },
      error: err => this.mostrarError(err, 'ADMIN_PRODUCTS.DEACTIVATE_ERROR'),
    });
  }

  quitarImagen() {
    const id = this.editandoId();
    if (id === null || !this.vistaPrevia()) return;
    if (!confirm(this.translate.instant('ADMIN_PRODUCTS.REMOVE_IMAGE_CONFIRM'))) return;

    this.adminService.quitarImagen(id).subscribe({
      next: () => {
        this.reiniciarImagen(null);
        this.alerta.exito(this.translate.instant('ADMIN_PRODUCTS.REMOVE_IMAGE_SUCCESS'));
      },
      error: err => this.mostrarError(err, 'ADMIN_PRODUCTS.REMOVE_IMAGE_ERROR'),
    });
  }

  cancelar() {
    this.editandoId.set(null);
    this.reiniciarForm(this.formularioVacio());
    this.reiniciarImagen(null);
  }

  hayCambiosSinGuardar(): boolean {
    return JSON.stringify(this.productoForm.getRawValue()) !== this.inicial
      || this.archivoImagen !== null
      || this.categoriaForm.controls.nombre.value !== this.nombreCategoriaInicial;
  }

  guardarCategoria() {
    if (this.categoriaForm.invalid) {
      this.categoriaForm.markAllAsTouched();
      return;
    }

    const nombre = this.categoriaForm.controls.nombre.value.trim();
    if (!nombre) {
      this.alerta.error(this.translate.instant('ADMIN_PRODUCTS.CATEGORY_NAME_REQUIRED'));
      return;
    }

    const id = this.categoriaEditandoId();
    const request: CategoryRequest = { name: nombre };
    const guardar$ = id === null
      ? this.adminService.crearCategoria(request)
      : this.adminService.editarCategoria(id, request);

    this.categoriaGuardando.set(true);
    guardar$.subscribe({
      next: () => {
        this.alerta.exito(this.translate.instant(
          id === null ? 'ADMIN_PRODUCTS.CATEGORY_CREATE_SUCCESS' : 'ADMIN_PRODUCTS.CATEGORY_UPDATE_SUCCESS'
        ));
        this.cancelarEdicionCategoria();
        this.cargarCategorias();
        this.categoriaGuardando.set(false);
      },
      error: err => {
        this.mostrarErrorCategoria(err, 'ADMIN_PRODUCTS.CATEGORY_SAVE_ERROR', 'ADMIN_PRODUCTS.CATEGORY_NAME_CONFLICT');
        this.categoriaGuardando.set(false);
      },
    });
  }

  editarCategoria(categoria: CategoryOptionResponse) {
    this.categoriaEditandoId.set(categoria.id);
    this.categoriaForm.reset({ nombre: categoria.name });
    this.nombreCategoriaInicial = categoria.name;
  }

  cancelarEdicionCategoria() {
    this.categoriaEditandoId.set(null);
    this.categoriaForm.reset({ nombre: '' });
    this.nombreCategoriaInicial = '';
  }

  borrarCategoria(categoria: CategoryOptionResponse) {
    if (!confirm(this.translate.instant('ADMIN_PRODUCTS.CATEGORY_DELETE_CONFIRM', { nombre: categoria.name }))) {
      return;
    }

    this.categoriaEliminandoId.set(categoria.id);
    this.adminService.borrarCategoria(categoria.id).subscribe({
      next: () => {
        this.alerta.exito(this.translate.instant('ADMIN_PRODUCTS.CATEGORY_DELETE_SUCCESS'));
        if (this.categoriaEditandoId() === categoria.id) this.cancelarEdicionCategoria();
        this.cargarCategorias();
        this.categoriaEliminandoId.set(null);
      },
      error: err => {
        this.mostrarErrorCategoria(err, 'ADMIN_PRODUCTS.CATEGORY_DELETE_ERROR', 'ADMIN_PRODUCTS.CATEGORY_DELETE_CONFLICT');
        this.categoriaEliminandoId.set(null);
      },
    });
  }

  private reiniciarForm(valor: ProductRequest) {
    this.productoForm.reset({
      sku: valor.sku,
      name: valor.name,
      description: valor.description ?? null,
      platform: valor.platform ?? null,
      type: valor.type,
      region: valor.region ?? null,
      faceValue: valor.faceValue ?? null,
      currency: valor.currency ?? null,
      salePrice: valor.salePrice,
      costPrice: valor.costPrice ?? null,
      redemptionInstructions: valor.redemptionInstructions ?? null,
      active: valor.active ?? true,
      categoryId: valor.categoryId ?? null,
    });
    this.inicial = JSON.stringify(this.productoForm.getRawValue());
  }

  private reiniciarImagen(urlActual: string | null) {
    this.liberarBlob();
    this.archivoImagen = null;
    this.vistaPrevia.set(urlActual);
    this.inputKey.update(k => k + 1); // recrea el input y borra el nombre del archivo
  }

  private formularioVacio(): ProductRequest {
    return {
      sku: '',
      name: '',
      type: 'GIFT_CARD',
      salePrice: 0,
      active: true,
    };
  }

  private liberarBlob() {
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = null;
    }
  }

  private mostrarError(_err: unknown, mensajeDefaultKey: string) {
    this.alerta.error(this.translate.instant(mensajeDefaultKey));
  }

  private mostrarErrorCategoria(err: unknown, mensajeDefaultKey: string, conflictoKey: string) {
    if (err instanceof HttpErrorResponse && err.status === 409) {
      this.alerta.error(this.translate.instant(conflictoKey));
      return;
    }
    this.alerta.error(this.translate.instant(mensajeDefaultKey));
  }
}