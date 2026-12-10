export interface Database {
  public: {
    Tables: {
      perfiles: {
        Row: {
          id: string;
          inicio_ciclo: string; // asegúrate del nombre
          avatar_url: string | null;
          display_name: string;
          user_id: string;
          perfil_completo: boolean;
          ciclo_actual: string;
          suscripcion_activa: boolean;
          rol: string;
          tipo_plan: string;
          email: string;
          fecha_expiracion: string | null;
          paypal_subscription_id: string | null;
          membership_version: number;
          membership_manual: boolean;
          membership_payment_method: string | null;
          paypal_status: string | null;
          paypal_checked_at: string | null;
        };
        Insert: {
          id?: string;
          inicio_ciclo: string;
          avatar_url?: string | null;
          display_name: string;
          user_id: string;
          perfil_completo?: boolean;
          ciclo_actual: string;
          suscripcion_activa?: boolean;
          rol?: string;
          tipo_plan?: string;
          email: string;
        };
        Update: Partial<Database["public"]["Tables"]["perfiles"]["Row"]>;
      };
    };
  };
}
