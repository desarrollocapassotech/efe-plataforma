import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  List,
  ListOrdered,
  Underline,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Texto visible del HTML del editor (sin etiquetas ni espacios). */
export const textoPlano = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .trim();

const ToolbarButton = ({
  command,
  icon: Icon,
  title,
  onEjecutar,
}: {
  command: string;
  icon: ComponentType<{ className?: string }>;
  title: string;
  onEjecutar: (command: string) => void;
}) => {
  const activo = document.queryCommandState?.(command) ?? false;
  return (
    <Button
      type="button"
      variant={activo ? 'default' : 'outline'}
      size="sm"
      // preventDefault: el botón no le saca el foco al editor (así el comando aplica a la selección)
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onEjecutar(command)}
      title={title}
      className="h-8 w-8 p-0"
    >
      <Icon className="h-4 w-4" />
    </Button>
  );
};

interface RichTextEditorProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  error?: string;
  onFieldBlur?: () => void;
}

/**
 * Editor de texto con formato (contentEditable). El contenido vive en el DOM y se informa
 * hacia arriba con onChange; el valor externo solo se vuelca al DOM cuando cambia desde
 * afuera (por ejemplo, cuando llegan los datos del cliente). El placeholder es puro CSS:
 * enfocar o desenfocar el editor nunca toca lo escrito (antes, volver a la pestaña del
 * navegador disparaba un focus que lo borraba).
 */
export const RichTextEditor = ({
  id,
  value,
  onChange,
  placeholder,
  error,
  onFieldBlur,
}: RichTextEditorProps) => {
  const editorRef = useRef<HTMLDivElement>(null);
  // Último HTML que salió del editor: si `value` coincide, no hay nada que volcar al DOM.
  const ultimoEmitido = useRef<string | null>(null);
  // Fuerza re-render tras un comando para refrescar el estado activo de la barra.
  const [, setTick] = useState(0);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || value === ultimoEmitido.current) return;
    if (editor.innerHTML !== value) editor.innerHTML = value;
    ultimoEmitido.current = value;
  }, [value]);

  const emitir = () => {
    const editor = editorRef.current;
    if (!editor) return;
    // Si quedó vacío (el navegador deja <br> o <p><br></p>), se vacía para que se vea el placeholder
    if (!editor.textContent?.trim() && !editor.querySelector('li')) editor.innerHTML = '';
    const html = editor.innerHTML;
    ultimoEmitido.current = html;
    onChange(html);
  };

  const ejecutar = (comando: string, valor?: string) => {
    editorRef.current?.focus();
    document.execCommand(comando, false, valor);
    emitir();
    setTick((t) => t + 1);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1 rounded-t-md border border-input bg-muted p-2">
        <ToolbarButton command="bold" icon={Bold} title="Negrita (Ctrl+B)" onEjecutar={ejecutar} />
        <ToolbarButton
          command="italic"
          icon={Italic}
          title="Cursiva (Ctrl+I)"
          onEjecutar={ejecutar}
        />
        <ToolbarButton
          command="underline"
          icon={Underline}
          title="Subrayado (Ctrl+U)"
          onEjecutar={ejecutar}
        />

        <div className="mx-1 h-6 w-px bg-border" />

        <ToolbarButton
          command="insertUnorderedList"
          icon={List}
          title="Lista con viñetas"
          onEjecutar={ejecutar}
        />
        <ToolbarButton
          command="insertOrderedList"
          icon={ListOrdered}
          title="Lista numerada"
          onEjecutar={ejecutar}
        />

        <div className="mx-1 h-6 w-px bg-border" />

        <ToolbarButton
          command="justifyLeft"
          icon={AlignLeft}
          title="Alinear a la izquierda"
          onEjecutar={ejecutar}
        />
        <ToolbarButton
          command="justifyCenter"
          icon={AlignCenter}
          title="Centrar"
          onEjecutar={ejecutar}
        />
        <ToolbarButton
          command="justifyRight"
          icon={AlignRight}
          title="Alinear a la derecha"
          onEjecutar={ejecutar}
        />

        <div className="mx-1 h-6 w-px bg-border" />

        <select
          onChange={(e) => ejecutar('fontSize', e.target.value)}
          defaultValue="3"
          className="h-8 rounded border border-input bg-background px-2 text-sm"
          title="Tamaño de fuente"
        >
          <option value="2">Pequeño</option>
          <option value="3">Normal</option>
          <option value="4">Grande</option>
          <option value="5">Muy Grande</option>
        </select>
      </div>

      <div
        ref={editorRef}
        id={id}
        role="textbox"
        aria-multiline="true"
        aria-invalid={error ? true : undefined}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitir}
        onBlur={() => onFieldBlur?.()}
        className={`min-h-[120px] max-h-[300px] overflow-y-auto rounded-b-md border border-t-0 p-3 text-sm leading-normal focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring empty:before:pointer-events-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)] ${
          error ? 'border-destructive' : 'border-input'
        }`}
      />

      {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
    </div>
  );
};
